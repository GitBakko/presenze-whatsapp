import { z } from "zod";
import { Prisma } from "@prisma/client";
import { prisma } from "./db";
import { planDayBatch, type ExistingRecord, type SubmittedRecord } from "./attendance/review-day";
import { applyDayBatch } from "./attendance/day-revision-service";
import { recomputeAnomaliesForDates } from "./attendance/recompute";
import { notificationsBus } from "./notifications-bus";
import { isValidDateString } from "./work-time-adjustments";
import { todayRome } from "./tz";

const RECORD_TYPES = ["ENTRY", "EXIT", "PAUSE_START", "PAUSE_END", "OVERTIME_START", "OVERTIME_END"] as const;

const proposedRecordSchema = z.object({
  id: z.string().min(1).optional(),
  type: z.enum(RECORD_TYPES),
  declaredTime: z.string().regex(/^(?:[01]\d|2[0-3]):[0-5]\d$/),
}).strict();

const createCorrectionSchema = z.object({
  date: z.string().refine(isValidDateString, "Data non valida"),
  reason: z.string().trim().min(5).max(2000),
  proposedRecords: z.array(proposedRecordSchema).max(20),
}).strict();

const reviewCorrectionSchema = z.object({
  decision: z.enum(["APPROVED", "REJECTED"]),
  reviewNotes: z.string().trim().max(2000).optional(),
}).strict();

function correctionError(kind: string, message: string) {
  return Object.assign(new Error(message), { kind });
}

function normalizeSnapshot(records: ExistingRecord[]) {
  return records
    .map(({ id, type, declaredTime }) => ({ id, type, declaredTime }))
    .sort((a, b) => a.id.localeCompare(b.id));
}

function presentRequest(request: {
  id: string;
  employeeId: string;
  date: string;
  reason: string;
  originalRecords: string;
  proposedRecords: string;
  status: string;
  reviewNotes: string | null;
  createdAt: Date;
  reviewedAt: Date | null;
  version: number;
  employee: { name: string; displayName: string | null };
  requestedBy: { id: string; name: string };
  reviewedBy: { id: string; name: string } | null;
}) {
  return {
    id: request.id,
    employeeId: request.employeeId,
    employeeName: request.employee.displayName ?? request.employee.name,
    date: request.date,
    reason: request.reason,
    originalRecords: JSON.parse(request.originalRecords) as ExistingRecord[],
    proposedRecords: JSON.parse(request.proposedRecords) as SubmittedRecord[],
    status: request.status,
    reviewNotes: request.reviewNotes,
    requestedBy: request.requestedBy,
    reviewedBy: request.reviewedBy,
    createdAt: request.createdAt.toISOString(),
    reviewedAt: request.reviewedAt?.toISOString() ?? null,
    version: request.version,
  };
}

const requestInclude = {
  employee: { select: { name: true, displayName: true } },
  requestedBy: { select: { id: true, name: true } },
  reviewedBy: { select: { id: true, name: true } },
} as const;

export async function listAttendanceCorrections(employeeId?: string, status?: string) {
  const requests = await prisma.attendanceCorrectionRequest.findMany({
    where: {
      ...(employeeId ? { employeeId } : {}),
      ...(status ? { status } : {}),
    },
    include: requestInclude,
    orderBy: { createdAt: "desc" },
    take: 200,
  });
  return requests.map(presentRequest);
}

export async function createAttendanceCorrection(userId: string, employeeId: string, input: unknown) {
  const parsed = createCorrectionSchema.safeParse(input);
  if (!parsed.success) throw correctionError("validation", "Controlla data, motivazione e timbrature proposte");
  const { date, reason, proposedRecords } = parsed.data;
  if (date > todayRome()) throw correctionError("validation", "Non puoi richiedere rettifiche per una data futura");

  const employee = await prisma.employee.findFirst({ where: { id: employeeId } });
  if (!employee) throw correctionError("not-found", "Dipendente non trovato nel tenant attivo");
  const pending = await prisma.attendanceCorrectionRequest.findFirst({
    where: { employeeId, date, status: "PENDING" },
    select: { id: true },
  });
  if (pending) throw correctionError("conflict", "Esiste già una richiesta in attesa per questo giorno");

  const currentRows = await prisma.attendanceRecord.findMany({
    where: { employeeId, date },
    orderBy: [{ declaredTime: "asc" }, { id: "asc" }],
  });
  const plan = planDayBatch(currentRows, proposedRecords);
  if (plan.unknownIds.length > 0) throw correctionError("conflict", "Le timbrature sono cambiate. Ricarica il giorno e riprova.");
  if (plan.collision) throw correctionError("conflict", "Due timbrature proposte hanno lo stesso tipo e orario");
  if (plan.toCreate.length + plan.toUpdate.length + plan.toDelete.length === 0) {
    throw correctionError("validation", "La proposta non contiene modifiche rispetto alle timbrature attuali");
  }

  const created = await prisma.attendanceCorrectionRequest.create({
    data: {
      employeeId,
      requestedById: userId,
      date,
      reason,
      originalRecords: JSON.stringify(normalizeSnapshot(currentRows)),
      proposedRecords: JSON.stringify(proposedRecords),
    },
    include: requestInclude,
  });
  return presentRequest(created);
}

export async function reviewAttendanceCorrection(id: string, reviewerId: string, input: unknown) {
  const parsed = reviewCorrectionSchema.safeParse(input);
  if (!parsed.success) throw correctionError("validation", "Decisione o note di revisione non valide");
  const { decision, reviewNotes } = parsed.data;

  if (decision === "REJECTED") {
    const request = await prisma.attendanceCorrectionRequest.findFirst({ where: { id }, include: requestInclude });
    if (!request) throw correctionError("not-found", "Richiesta di rettifica non trovata");
    if (request.status !== "PENDING") throw correctionError("conflict", "La richiesta è già stata revisionata");
    const updated = await prisma.attendanceCorrectionRequest.update({
      where: { id },
      data: { status: decision, reviewNotes: reviewNotes ?? null, reviewedById: reviewerId, reviewedAt: new Date(), version: { increment: 1 } },
      include: requestInclude,
    });
    return presentRequest(updated);
  }

  let employeeName = "";
  let employeeId = "";
  let date = "";
  try {
    const approved = await prisma.$transaction(async (tx) => {
      const request = await tx.attendanceCorrectionRequest.findFirst({ where: { id }, include: requestInclude });
      if (!request) throw correctionError("not-found", "Richiesta di rettifica non trovata");
      if (request.status !== "PENDING") throw correctionError("conflict", "La richiesta è già stata revisionata");

      const currentRows = await tx.attendanceRecord.findMany({
        where: { employeeId: request.employeeId, date: request.date },
        orderBy: [{ declaredTime: "asc" }, { id: "asc" }],
      });
      const original = JSON.parse(request.originalRecords) as ExistingRecord[];
      if (JSON.stringify(normalizeSnapshot(currentRows)) !== JSON.stringify(normalizeSnapshot(original))) {
        throw correctionError("stale", "Le timbrature sono cambiate dopo la richiesta. Rifiutala e chiedi una nuova proposta.");
      }
      const proposed = JSON.parse(request.proposedRecords) as SubmittedRecord[];
      const plan = planDayBatch(currentRows, proposed);
      if (plan.unknownIds.length > 0 || plan.collision) throw correctionError("stale", "La proposta non è più applicabile allo stato attuale");

      await applyDayBatch(tx, {
        employeeId: request.employeeId,
        date: request.date,
        existingRows: currentRows,
        plan,
        editorId: reviewerId,
        reason: request.reason,
        source: "EMPLOYEE_REQUEST",
        correctionRequestId: request.id,
      });
      const updated = await tx.attendanceCorrectionRequest.update({
        where: { id: request.id },
        data: { status: decision, reviewNotes: reviewNotes ?? null, reviewedById: reviewerId, reviewedAt: new Date(), version: { increment: 1 } },
        include: requestInclude,
      });
      employeeId = request.employeeId;
      employeeName = request.employee.displayName ?? request.employee.name;
      date = request.date;
      return updated;
    });

    try {
      await recomputeAnomaliesForDates(employeeId, employeeName, [date]);
    } catch (error) {
      console.error("[attendance-corrections] anomaly sync failed", error);
    }
    notificationsBus.publish({
      employeeId, employeeName, action: "RECORD_UPDATED", time: "", date,
      details: { recordType: "EMPLOYEE_REQUEST" },
    });
    return presentRequest(approved);
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
      throw correctionError("conflict", "La proposta crea una timbratura duplicata");
    }
    throw error;
  }
}
