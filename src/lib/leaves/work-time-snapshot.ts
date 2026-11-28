import { calcDailyHoursFromMap, type EmployeeForBalance } from "./balance";
import { dayOfWeekIso } from "./working-days";
import {
  adjustedCalendarDays,
  adjustedHourlyLeave,
  adjustedWorkingDays,
  dailyWorkTime,
  type DailyWorkTime,
  type WorkTimeAdjustmentPeriod,
} from "../work-time-adjustments";
import {
  appliesScheduleFallback,
  buildWorkingScheduleMap,
  CONTRACT_DAILY_HOURS,
  effectiveScheduledHours,
  FALLBACK_WORKING_DOWS,
} from "../employees/schedule-fallback";

export interface LeaveSnapshotInput {
  type: string;
  startDate: string;
  endDate: string;
  hours?: number | null;
  employee: Pick<EmployeeForBalance, "contractType" | "schedule">;
  workTimeAdjustments?: WorkTimeAdjustmentPeriod[];
}

export interface LeaveWorkTimeData {
  contractMinutes: number;
  effectiveMinutes: number;
  consumption: number;
  workTimeSnapshot: string;
}

function contractMinutesOn(input: LeaveSnapshotInput, date: string): number {
  const dow = dayOfWeekIso(date);
  if (appliesScheduleFallback(input.employee.schedule.length, input.employee.contractType)) {
    return FALLBACK_WORKING_DOWS.includes(dow)
      ? Math.round((CONTRACT_DAILY_HOURS[input.employee.contractType] ?? 8) * 60)
      : 0;
  }
  const scheduleMap = new Map(input.employee.schedule.map((row) => [row.dayOfWeek, row]));
  return Math.round(effectiveScheduledHours(calcDailyHoursFromMap(scheduleMap, dow), false, dow, input.employee.contractType) * 60);
}

export function buildLeaveWorkTimeData(input: LeaveSnapshotInput): LeaveWorkTimeData {
  const periods = input.workTimeAdjustments ?? [];
  const days: DailyWorkTime[] = [];
  let date = input.startDate;
  while (date <= input.endDate) {
    days.push(dailyWorkTime(date, contractMinutesOn(input, date), periods));
    const next = new Date(`${date}T12:00:00Z`);
    next.setUTCDate(next.getUTCDate() + 1);
    date = next.toISOString().slice(0, 10);
  }

  const scheduleMap = buildWorkingScheduleMap(input.employee.schedule, input.employee.contractType);

  let consumption: number;
  if (input.type === "VACATION") {
    consumption = adjustedWorkingDays(input.startDate, input.endDate, scheduleMap, periods);
  } else if (input.type === "VACATION_HALF_AM" || input.type === "VACATION_HALF_PM") {
    consumption = Math.round(0.5 * (days[0]?.workFactor ?? 0) * 100) / 100;
  } else if (input.type === "SICK") {
    consumption = adjustedCalendarDays(input.startDate, input.endDate, periods);
  } else {
    consumption = adjustedHourlyLeave(input.type, input.hours ?? 0, input.startDate, periods);
  }

  return {
    contractMinutes: days.reduce((sum, day) => sum + day.contractMinutes, 0),
    effectiveMinutes: days.reduce((sum, day) => sum + day.effectiveMinutes, 0),
    consumption,
    workTimeSnapshot: JSON.stringify({ days, consumption }),
  };
}

export function hourlyLeaveExceedsEffectiveMinutes(
  type: string,
  hours: number | null | undefined,
  workTimeSnapshot: string,
): boolean {
  if (type !== "ROL" || hours == null) return false;
  const firstDay = (JSON.parse(workTimeSnapshot) as { days: DailyWorkTime[] }).days[0];
  return Math.round(hours * 60) > (firstDay?.effectiveMinutes ?? 0);
}
