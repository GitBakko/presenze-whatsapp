import { Prisma } from "@prisma/client";
import { prisma } from "./db";
import { validateWorkTimeAdjustments, type WorkTimeAdjustmentPeriod } from "./work-time-adjustments";

export interface WorkTimeAdjustmentInput extends WorkTimeAdjustmentPeriod {
  notes?: string | null;
}

export class WorkTimeAdjustmentError extends Error {
  constructor(
    public readonly status: number,
    message: string,
  ) {
    super(message);
  }
}

function auditValue(period: WorkTimeAdjustmentInput): string {
  return JSON.stringify({
    startDate: period.startDate,
    endDate: period.endDate,
    reductionPercent: period.reductionPercent,
    notes: period.notes ?? null,
  });
}

function validate(period: WorkTimeAdjustmentInput): void {
  const error = validateWorkTimeAdjustments([period]);
  if (error) throw new WorkTimeAdjustmentError(400, error);
}

export async function createWorkTimeAdjustment(
  employeeId: string,
  input: WorkTimeAdjustmentInput,
  actorUserId: string,
) {
  validate(input);
  const employee = await prisma.employee.findFirst({ where: { id: employeeId }, select: { id: true } });
  if (!employee) throw new WorkTimeAdjustmentError(404, "Dipendente non trovato");

  return prisma.$transaction(async (tx) => {
    const overlap = await tx.workTimeAdjustment.findFirst({
      where: { employeeId, deletedAt: null, startDate: { lte: input.endDate }, endDate: { gte: input.startDate } },
      select: { id: true },
    });
    if (overlap) throw new WorkTimeAdjustmentError(409, "Il periodo si sovrappone a una riduzione esistente");

    const adjustment = await tx.workTimeAdjustment.create({
      data: {
        employeeId,
        startDate: input.startDate,
        endDate: input.endDate,
        reductionPercent: input.reductionPercent,
        notes: input.notes?.trim() || null,
        createdById: actorUserId,
      },
    });
    await tx.workTimeAdjustmentAudit.create({
      data: {
        adjustmentId: adjustment.id,
        employeeId,
        action: "CREATE",
        newValue: auditValue(input),
        editedById: actorUserId,
      },
    });
    return adjustment;
  }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
}

export async function updateWorkTimeAdjustment(
  id: string,
  input: WorkTimeAdjustmentInput,
  expectedVersion: number,
  actorUserId: string,
  reason?: string | null,
) {
  validate(input);
  if (!Number.isInteger(expectedVersion) || expectedVersion < 1) {
    throw new WorkTimeAdjustmentError(400, "Versione non valida");
  }

  return prisma.$transaction(async (tx) => {
    const existing = await tx.workTimeAdjustment.findFirst({ where: { id, deletedAt: null } });
    if (!existing) throw new WorkTimeAdjustmentError(404, "Periodo non trovato");

    const overlap = await tx.workTimeAdjustment.findFirst({
      where: {
        id: { not: id },
        employeeId: existing.employeeId,
        deletedAt: null,
        startDate: { lte: input.endDate },
        endDate: { gte: input.startDate },
      },
      select: { id: true },
    });
    if (overlap) throw new WorkTimeAdjustmentError(409, "Il periodo si sovrappone a una riduzione esistente");

    const updated = await tx.workTimeAdjustment.updateMany({
      where: { id, version: expectedVersion, deletedAt: null },
      data: {
        startDate: input.startDate,
        endDate: input.endDate,
        reductionPercent: input.reductionPercent,
        notes: input.notes?.trim() || null,
        version: { increment: 1 },
      },
    });
    if (updated.count === 0) {
      throw new WorkTimeAdjustmentError(409, "Il periodo è stato modificato da un altro utente; ricarica e riprova");
    }

    await tx.workTimeAdjustmentAudit.create({
      data: {
        adjustmentId: id,
        employeeId: existing.employeeId,
        action: "UPDATE",
        oldValue: auditValue(existing),
        newValue: auditValue(input),
        reason: reason?.trim() || null,
        editedById: actorUserId,
      },
    });
    return tx.workTimeAdjustment.findFirst({ where: { id } });
  }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
}


export async function deleteWorkTimeAdjustment(
  id: string,
  expectedVersion: number,
  actorUserId: string,
  reason?: string | null,
) {
  if (!Number.isInteger(expectedVersion) || expectedVersion < 1) {
    throw new WorkTimeAdjustmentError(400, "Versione non valida");
  }

  return prisma.$transaction(async (tx) => {
    const existing = await tx.workTimeAdjustment.findFirst({ where: { id, deletedAt: null } });
    if (!existing) throw new WorkTimeAdjustmentError(404, "Periodo non trovato o già annullato");

    const deleted = await tx.workTimeAdjustment.updateMany({
      where: { id, version: expectedVersion, deletedAt: null },
      data: {
        deletedAt: new Date(),
        deletedById: actorUserId,
        deletionReason: reason?.trim() || null,
        version: { increment: 1 },
      },
    });
    if (deleted.count === 0) {
      throw new WorkTimeAdjustmentError(409, "Il periodo è stato modificato da un altro utente; ricarica e riprova");
    }

    await tx.workTimeAdjustmentAudit.create({
      data: {
        adjustmentId: id,
        employeeId: existing.employeeId,
        action: "DELETE",
        oldValue: auditValue(existing),
        reason: reason?.trim() || null,
        editedById: actorUserId,
      },
    });
    return tx.workTimeAdjustment.findFirst({ where: { id } });
  }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
}
