// src/app/api/presenze/review/day/route.ts
import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { checkAuth } from "@/lib/auth-guard";
import { auth } from "@/lib/auth";
import { notificationsBus } from "@/lib/notifications-bus";
import { recomputeAnomaliesForDates } from "@/lib/attendance/recompute";
import { planDayBatch, type SubmittedRecord } from "@/lib/attendance/review-day";
import { applyDayBatch } from "@/lib/attendance/day-revision-service";
import { LEAVE_TYPES, type LeaveType } from "@/lib/leaves";

const VALID_TYPES = ["ENTRY", "EXIT", "PAUSE_START", "PAUSE_END", "OVERTIME_START", "OVERTIME_END"];

/**
 * GET /api/presenze/review/day?employeeId=&date=
 * Feeds the Revisione Presenze day popup: the day's timbrature plus every leave
 * overlapping that date (so a multi-day ferie covering the date is included even
 * though it starts earlier). Rejected leaves are excluded.
 */
export async function GET(request: NextRequest) {
  const denied = await checkAuth();
  if (denied) return denied;

  const { searchParams } = new URL(request.url);
  const employeeId = searchParams.get("employeeId");
  const date = searchParams.get("date");
  if (!employeeId || !date) {
    return NextResponse.json({ error: "Parametri obbligatori: employeeId, date" }, { status: 400 });
  }
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
    return NextResponse.json({ error: "Formato data non valido (YYYY-MM-DD)" }, { status: 400 });
  }

  const [records, leaves] = await Promise.all([
    prisma.attendanceRecord.findMany({
      where: { employeeId, date },
      orderBy: [{ declaredTime: "asc" }],
      select: { id: true, type: true, declaredTime: true },
    }),
    prisma.leaveRequest.findMany({
      where: {
        employeeId,
        status: { not: "REJECTED" },
        startDate: { lte: date },
        endDate: { gte: date },
      },
      orderBy: [{ startDate: "asc" }],
    }),
  ]);

  return NextResponse.json({
    records,
    leaves: leaves.map((l) => ({
      id: l.id,
      type: l.type,
      typeLabel: LEAVE_TYPES[l.type as LeaveType]?.label ?? l.type,
      unit: LEAVE_TYPES[l.type as LeaveType]?.unit ?? "days",
      startDate: l.startDate,
      endDate: l.endDate,
      spansMultipleDays: l.startDate !== l.endDate,
      hours: l.hours,
      status: l.status,
      version: l.version,
    })),
  });
}

export async function PUT(request: NextRequest) {
  const denied = await checkAuth();
  if (denied) return denied;

  const session = await auth();
  const editorId = session?.user?.id ?? null;

  const body = await request.json();
  const { employeeId, date, records, reason } = body as {
    employeeId: string;
    date: string;
    records: SubmittedRecord[];
    reason?: string;
  };

  if (!employeeId || !date || !Array.isArray(records)) {
    return NextResponse.json({ error: "Campi obbligatori: employeeId, date, records[]" }, { status: 400 });
  }
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
    return NextResponse.json({ error: "Formato data non valido (YYYY-MM-DD)" }, { status: 400 });
  }
  for (const r of records) {
    if (!VALID_TYPES.includes(r.type)) {
      return NextResponse.json({ error: `Tipo non valido: ${r.type}` }, { status: 400 });
    }
    if (!/^\d{2}:\d{2}$/.test(r.declaredTime)) {
      return NextResponse.json({ error: `Orario non valido: ${r.declaredTime}` }, { status: 400 });
    }
  }

  const employee = await prisma.employee.findFirst({ where: { id: employeeId } });
  if (!employee) {
    return NextResponse.json({ error: "Dipendente non trovato" }, { status: 404 });
  }

  const existingRows = await prisma.attendanceRecord.findMany({
    where: { employeeId, date },
    orderBy: [{ declaredTime: "asc" }],
  });
  const plan = planDayBatch(
    existingRows.map((r) => ({ id: r.id, type: r.type, declaredTime: r.declaredTime })),
    records,
  );

  if (plan.unknownIds.length > 0) {
    return NextResponse.json(
      { error: `Record non trovati (stato non aggiornato): ${plan.unknownIds.join(", ")}` },
      { status: 409 },
    );
  }
  if (plan.collision) {
    return NextResponse.json(
      { error: "Due registrazioni hanno lo stesso tipo e orario nello stesso giorno" },
      { status: 409 },
    );
  }

  try {
    await prisma.$transaction(async (tx) => {
      await applyDayBatch(tx, {
        employeeId, date, existingRows, plan, editorId, reason, source: "REVIEW",
      });
    });
  } catch (err) {
    // Unique-constraint races inside the tx land here.
    const msg = String(err);
    if (msg.includes("Unique constraint")) {
      return NextResponse.json(
        { error: "Conflitto: esiste già una registrazione con lo stesso tipo e orario" },
        { status: 409 },
      );
    }
    console.error("[review/day] transaction failed:", err);
    return NextResponse.json({ error: "Salvataggio non riuscito" }, { status: 500 });
  }

  // ONE recompute for the day (closes POST/DELETE gap; batch never N-fires).
  try {
    await recomputeAnomaliesForDates(employeeId, employee.displayName || employee.name, [date]);
  } catch (err) {
    console.error("[review/day] anomaly sync failed:", err);
  }

  try {
    notificationsBus.publish({
      employeeId,
      employeeName: employee.displayName || employee.name,
      action: "RECORD_UPDATED",
      time: "",
      date,
      details: { recordType: "BATCH" },
    });
  } catch (err) {
    console.error("[review/day] bus publish failed:", err);
  }

  return NextResponse.json({ ok: true, created: plan.toCreate.length, updated: plan.toUpdate.length, deleted: plan.toDelete.length });
}
