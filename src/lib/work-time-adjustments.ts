import { expandToWorkingDays, type ScheduleMap } from "./leaves/working-days";

export interface WorkTimeAdjustmentPeriod {
  startDate: string;
  endDate: string;
  reductionPercent: number;
}

export interface DailyWorkTime {
  date: string;
  reductionPercent: number;
  contractMinutes: number;
  effectiveMinutes: number;
  workFactor: number;
}

export interface LeaveWorkTimeSnapshot {
  days: DailyWorkTime[];
  consumption: number;
}

export function parseLeaveWorkTimeSnapshot(value?: string | null): LeaveWorkTimeSnapshot | null {
  if (!value) return null;
  try {
    const parsed = JSON.parse(value) as LeaveWorkTimeSnapshot;
    return Array.isArray(parsed.days) && Number.isFinite(parsed.consumption) ? parsed : null;
  } catch {
    return null;
  }
}

const round2 = (value: number) => Math.round(value * 100) / 100;

export function isValidDateString(value: string): boolean {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!match) return false;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  if (month < 1 || month > 12 || day < 1) return false;
  const isLeapYear = year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0);
  const daysInMonth = [31, isLeapYear ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
  return day <= daysInMonth[month - 1];
}

export function reductionPercentOn(date: string, periods: WorkTimeAdjustmentPeriod[]): number {
  return periods.find((period) => period.startDate <= date && date <= period.endDate)?.reductionPercent ?? 0;
}

export function effectiveContractMinutes(
  contractMinutes: number,
  date: string,
  periods: WorkTimeAdjustmentPeriod[],
): number {
  return Math.round(contractMinutes * (100 - reductionPercentOn(date, periods)) / 100);
}

export function dailyWorkTime(
  date: string,
  contractMinutes: number,
  periods: WorkTimeAdjustmentPeriod[],
): DailyWorkTime {
  const reductionPercent = reductionPercentOn(date, periods);
  const effectiveMinutes = effectiveContractMinutes(contractMinutes, date, periods);
  return {
    date,
    reductionPercent,
    contractMinutes,
    effectiveMinutes,
    workFactor: contractMinutes > 0 ? effectiveMinutes / contractMinutes : 0,
  };
}

export function adjustedWorkingDays(
  startDate: string,
  endDate: string,
  scheduleMap: ScheduleMap,
  periods: WorkTimeAdjustmentPeriod[],
): number {
  if (periods.length === 0) return expandToWorkingDays(startDate, endDate, scheduleMap).length;
  const days = expandToWorkingDays(startDate, endDate, scheduleMap)
    .reduce((sum, date) => sum + (100 - reductionPercentOn(date, periods)) / 100, 0);
  return round2(days);
}

export function adjustedCalendarDays(startDate: string, endDate: string, periods: WorkTimeAdjustmentPeriod[]): number {
  if (startDate > endDate) return 0;
  let total = 0;
  let date = startDate;
  while (date <= endDate) {
    total += (100 - reductionPercentOn(date, periods)) / 100;
    const next = new Date(`${date}T12:00:00Z`);
    next.setUTCDate(next.getUTCDate() + 1);
    date = next.toISOString().slice(0, 10);
  }
  return round2(total);
}

export function adjustedHourlyLeave(
  type: string,
  hours: number,
  date: string,
  periods: WorkTimeAdjustmentPeriod[],
): number {
  if (type === "ROL") return hours;
  return round2(hours * (100 - reductionPercentOn(date, periods)) / 100);
}

export function monthlyAccrualFactor(
  year: number,
  month: number,
  scheduleMap: ScheduleMap,
  periods: WorkTimeAdjustmentPeriod[],
): number {
  if (periods.length === 0) return 1;
  const startDate = `${year}-${String(month + 1).padStart(2, "0")}-01`;
  const lastDay = new Date(Date.UTC(year, month + 1, 0)).getUTCDate();
  const endDate = `${year}-${String(month + 1).padStart(2, "0")}-${String(lastDay).padStart(2, "0")}`;
  const workingDays = expandToWorkingDays(startDate, endDate, scheduleMap);
  if (workingDays.length === 0) return 1;
  return adjustedWorkingDays(startDate, endDate, scheduleMap, periods) / workingDays.length;
}

export function validateWorkTimeAdjustments(periods: WorkTimeAdjustmentPeriod[]): string | null {
  const sorted = [...periods].sort((a, b) => a.startDate.localeCompare(b.startDate));
  for (let index = 0; index < sorted.length; index++) {
    const period = sorted[index];
    if (!isValidDateString(period.startDate) || !isValidDateString(period.endDate)) {
      return "Date non valide";
    }
    if (period.startDate > period.endDate) return "Intervallo non valido";
    if (!Number.isFinite(period.reductionPercent) || period.reductionPercent < 1 || period.reductionPercent > 100) {
      return "La riduzione deve essere tra 1% e 100%";
    }
    if (index > 0 && period.startDate <= sorted[index - 1].endDate) {
      return "I periodi di cassa integrazione non possono sovrapporsi";
    }
  }
  return null;
}
