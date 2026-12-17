import type { Prisma } from "@prisma/client";
import type { DayBatchPlan, ExistingRecord } from "./review-day";

type DayRevisionTx = Pick<Prisma.TransactionClient, "attendanceRecord" | "attendanceRecordEdit">;

export async function applyDayBatch(
  tx: DayRevisionTx,
  input: {
    employeeId: string;
    date: string;
    existingRows: ExistingRecord[];
    plan: DayBatchPlan;
    editorId: string | null;
    reason?: string | null;
    source: "REVIEW" | "EMPLOYEE_REQUEST";
    correctionRequestId?: string;
  },
) {
  const { employeeId, date, existingRows, plan, editorId, reason, source, correctionRequestId } = input;
  const existingById = new Map(existingRows.map((row) => [row.id, row]));

  for (const id of plan.toDelete) {
    const current = existingById.get(id)!;
    await tx.attendanceRecord.delete({ where: { id } });
    if (editorId) {
      await tx.attendanceRecordEdit.create({
        data: {
          recordId: null, employeeId, date, editedById: editorId, action: "DELETE",
          oldType: current.type, oldDeclaredTime: current.declaredTime, oldDate: date,
          reason: reason ?? null, source, correctionRequestId: correctionRequestId ?? null,
          changedFields: JSON.stringify(["type", "declaredTime", "date"]),
        },
      });
    }
  }

  for (let i = 0; i < plan.toUpdate.length; i++) {
    await tx.attendanceRecord.update({
      where: { id: plan.toUpdate[i].id },
      data: { declaredTime: `__tmp_${i}__` },
    });
  }
  for (const update of plan.toUpdate) {
    const current = existingById.get(update.id)!;
    await tx.attendanceRecord.update({
      where: { id: update.id },
      data: { type: update.type, declaredTime: update.declaredTime },
    });
    if (editorId) {
      await tx.attendanceRecordEdit.create({
        data: {
          recordId: update.id, employeeId, date, editedById: editorId, action: "UPDATE",
          oldType: current.type, oldDeclaredTime: current.declaredTime, oldDate: date,
          newType: update.type, newDeclaredTime: update.declaredTime, newDate: date,
          reason: reason ?? null, source, correctionRequestId: correctionRequestId ?? null,
          changedFields: JSON.stringify([
            current.type !== update.type ? "type" : null,
            current.declaredTime !== update.declaredTime ? "declaredTime" : null,
          ].filter(Boolean)),
        },
      });
    }
  }

  for (const create of plan.toCreate) {
    const created = await tx.attendanceRecord.create({
      data: {
        employeeId, date, type: create.type, declaredTime: create.declaredTime,
        messageTime: create.declaredTime,
        rawMessage: source === "EMPLOYEE_REQUEST"
          ? `[Rettifica dipendente ${correctionRequestId}] ${create.type} ${create.declaredTime}`
          : `[Revisione presenze] ${create.type} ${create.declaredTime}`,
        source: "MANUAL", isManual: true,
      },
    });
    if (editorId) {
      await tx.attendanceRecordEdit.create({
        data: {
          recordId: created.id, employeeId, date, editedById: editorId, action: "CREATE",
          newType: create.type, newDeclaredTime: create.declaredTime, newDate: date,
          reason: reason ?? null, source, correctionRequestId: correctionRequestId ?? null,
          changedFields: JSON.stringify(["type", "declaredTime", "date"]),
        },
      });
    }
  }
}
