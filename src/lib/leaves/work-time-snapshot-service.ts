import type { Prisma } from "@prisma/client";
import { prisma } from "../db";
import { buildLeaveWorkTimeData, type LeaveWorkTimeData } from "./work-time-snapshot";

export async function getLeaveWorkTimeData(
  employeeId: string,
  input: { type: string; startDate: string; endDate: string; hours?: number | null },
  db: Prisma.TransactionClient | typeof prisma = prisma,
): Promise<LeaveWorkTimeData> {
  const employee = await db.employee.findFirst({
    where: { id: employeeId },
    include: { schedule: true },
  });
  if (!employee) throw new Error("Dipendente non trovato");
  const workTimeAdjustments = await db.workTimeAdjustment.findMany({
    where: { employeeId, deletedAt: null, startDate: { lte: input.endDate }, endDate: { gte: input.startDate } },
  });
  return buildLeaveWorkTimeData({ ...input, employee, workTimeAdjustments });
}
