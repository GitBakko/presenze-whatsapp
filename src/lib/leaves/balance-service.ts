import { prisma, getTenantId } from "../db";
import { computeLeaveBalanceFromData, type LeaveBalanceSummary, type LeaveType } from "./balance";

const ITALIAN_MONTHS: Record<string, number> = {
  gennaio: 1, febbraio: 2, marzo: 3, aprile: 4, maggio: 5, giugno: 6,
  luglio: 7, agosto: 8, settembre: 9, ottobre: 10, novembre: 11, dicembre: 12,
};

export function parsePayrollMonthLabel(sourceMonth: string): number | null {
  const first = sourceMonth.trim().split(/\s+/)[0]?.toLowerCase();
  return first ? (ITALIAN_MONTHS[first] ?? null) : null;
}

export async function getPayrollCutoffEnd(year: number): Promise<string | null> {
  const latest = await prisma.payrollImport.findFirst({
    where: { year },
    orderBy: { createdAt: "desc" },
    select: { sourceMonth: true },
  });
  if (!latest) return null;
  const m = parsePayrollMonthLabel(latest.sourceMonth);
  return m ? `${year}-${String(m).padStart(2, "0")}-31` : null;
}

export async function computeLeaveBalance(
  employeeId: string,
  year: number,
): Promise<LeaveBalanceSummary> {
  const employee = await prisma.employee.findFirst({
    where: { id: employeeId },
    include: { schedule: true },
  });

  if (!employee) throw new Error("Dipendente non trovato");

  const yearStart = `${year}-01-01`;
  const yearEnd = `${year}-12-31`;

  const [balance, approvedLeaves, cutoffEnd, workTimeAdjustments] = await Promise.all([
    prisma.leaveBalance.findFirst({
      where: { tenantId: getTenantId(), employeeId, year },
    }),
    prisma.leaveRequest.findMany({
      where: {
        employeeId,
        status: "APPROVED",
        startDate: { gte: yearStart, lte: yearEnd },
      },
    }),
    getPayrollCutoffEnd(year),
    prisma.workTimeAdjustment.findMany({
      where: { employeeId, deletedAt: null, startDate: { lte: yearEnd }, endDate: { gte: yearStart } },
    }),
  ]);

  return computeLeaveBalanceFromData(
    {
      id: employee.id,
      hireDate: employee.hireDate,
      terminationDate: employee.terminationDate,
      contractType: employee.contractType,
      schedule: employee.schedule,
    },
    balance,
    approvedLeaves,
    year,
    new Date(),
    cutoffEnd,
    workTimeAdjustments,
  );
}

export async function getLeaveForDate(
  employeeId: string,
  date: string,
): Promise<{ type: LeaveType; hours?: number; timeSlots?: { from: string; to: string }[] } | null> {
  const leave = await prisma.leaveRequest.findFirst({
    where: {
      employeeId,
      status: "APPROVED",
      startDate: { lte: date },
      endDate: { gte: date },
    },
  });

  if (!leave) return null;

  return {
    type: leave.type as LeaveType,
    hours: leave.hours ?? undefined,
    timeSlots: leave.timeSlots ? JSON.parse(leave.timeSlots) : undefined,
  };
}
