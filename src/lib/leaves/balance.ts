import { expandToWorkingDays } from "./working-days";
import { buildWorkingScheduleMap, CONTRACT_DAILY_HOURS, hasWorkBlock } from "../employees/schedule-fallback";
import {
  adjustedCalendarDays,
  adjustedHourlyLeave,
  monthlyAccrualFactor,
  parseLeaveWorkTimeSnapshot,
  reductionPercentOn,
  type WorkTimeAdjustmentPeriod,
} from "../work-time-adjustments";

// ── Leave type definitions ──

export const LEAVE_TYPES = {
  VACATION: { label: "Ferie", unit: "days", scalesFrom: "vacation" },
  VACATION_HALF_AM: { label: "Ferie (mattina)", unit: "days", scalesFrom: "vacation" },
  VACATION_HALF_PM: { label: "Ferie (pomeriggio)", unit: "days", scalesFrom: "vacation" },
  ROL: { label: "Permesso orario (ROL)", unit: "hours", scalesFrom: "rol" },
  SICK: { label: "Malattia", unit: "days", scalesFrom: null },
  BEREAVEMENT: { label: "Lutto", unit: "hours", scalesFrom: "rol" },
  MARRIAGE: { label: "Matrimonio", unit: "hours", scalesFrom: "rol" },
  LAW_104: { label: "L. 104", unit: "hours", scalesFrom: "rol" },
  MEDICAL_VISIT: { label: "Visita medica", unit: "hours", scalesFrom: "rol" },
} as const;

export type LeaveType = keyof typeof LEAVE_TYPES;

// ── Accrual constants (CCNL Commercio) ──

const FULL_TIME_WEEKLY_HOURS = 40;
const VACATION_DAYS_PER_MONTH_FT = 2; // 24 days/year for full-time
const ROL_HOURS_PER_MONTH_FT = 4;     // 48 hours/year for full-time

// ── Weekly hours calculation ──

interface ScheduleBlock {
  block1Start: string | null;
  block1End: string | null;
  block2Start: string | null;
  block2End: string | null;
}

function timeToMinutes(t: string): number {
  const [h, m] = t.split(":").map(Number);
  return h * 60 + m;
}

function blockHours(block: ScheduleBlock): number {
  let minutes = 0;
  if (block.block1Start && block.block1End) {
    minutes += timeToMinutes(block.block1End) - timeToMinutes(block.block1Start);
  }
  if (block.block2Start && block.block2End) {
    minutes += timeToMinutes(block.block2End) - timeToMinutes(block.block2Start);
  }
  return minutes / 60;
}

/** Calculate total weekly hours from an employee's schedule rows */
export function calcWeeklyHours(schedule: ScheduleBlock[]): number {
  return Math.round(schedule.reduce((sum, s) => sum + blockHours(s), 0) * 10) / 10;
}

/** Calculate daily expected hours for a specific day of week */
export function calcDailyHours(_schedule: ScheduleBlock[], _dayOfWeek: number): number {
  return 0; // placeholder, overridden by calcDailyHoursFromMap
}

export function calcDailyHoursFromMap(
  scheduleMap: Map<number, ScheduleBlock>,
  dayOfWeek: number
): number {
  const day = scheduleMap.get(dayOfWeek);
  if (!day) return 0;
  return blockHours(day);
}

// ── Accrual proportioning ──

/** Get the proportioning ratio for a part-time employee */
function getProportionRatio(weeklyHours: number): number {
  if (weeklyHours >= FULL_TIME_WEEKLY_HOURS) return 1;
  return weeklyHours / FULL_TIME_WEEKLY_HOURS;
}

/** Monthly vacation accrual in days */
export function monthlyVacationAccrual(weeklyHours: number): number {
  return Math.round(VACATION_DAYS_PER_MONTH_FT * getProportionRatio(weeklyHours) * 100) / 100;
}

/** Monthly ROL accrual in hours */
export function monthlyRolAccrual(weeklyHours: number): number {
  return Math.round(ROL_HOURS_PER_MONTH_FT * getProportionRatio(weeklyHours) * 100) / 100;
}

/**
 * Months of accrual still to come in `year` AFTER the current month (the current
 * month's accrual is already in the residual), capped at the termination month.
 * `now` is injectable for deterministic tests.
 */
export function remainingAccrualMonths(now: Date, year: number, terminationDate: Date | null): number {
  if (now.getFullYear() > year) return 0;
  const curMonth = now.getFullYear() < year ? -1 : now.getMonth(); // -1 → whole future year accrues
  let endMonth = 11;
  if (terminationDate) {
    const t = new Date(terminationDate);
    if (t.getFullYear() < year) return 0;
    if (t.getFullYear() === year) endMonth = Math.min(11, t.getMonth());
  }
  return Math.max(0, endMonth - curMonth);
}

/**
 * Project a CURRENT residual forward to year-end by adding the accrual that will
 * still mature (2 ferie days + 4 ROL hours per month, pro-rated by weeklyHours).
 * Used by the amortization predictor so it spreads the WHOLE year-end monte —
 * zeroing it by 31/12 instead of leaving the future accrual unamortized.
 */
export function projectYearEndResidual(
  vacationRemaining: number,
  rolRemaining: number,
  weeklyHours: number,
  now: Date,
  year: number,
  terminationDate: Date | null,
  scheduleMap?: Map<number, unknown>,
  workTimeAdjustments: WorkTimeAdjustmentPeriod[] = [],
): { vacationRemaining: number; rolRemaining: number } {
  let months = remainingAccrualMonths(now, year, terminationDate);
  if (scheduleMap && now.getFullYear() <= year) {
    const firstMonth = now.getFullYear() < year ? 0 : now.getMonth() + 1;
    let endMonth = 11;
    if (terminationDate) {
      const termination = new Date(terminationDate);
      if (termination.getFullYear() < year) endMonth = -1;
      else if (termination.getFullYear() === year) endMonth = Math.min(endMonth, termination.getMonth());
    }
    months = 0;
    for (let month = firstMonth; month <= endMonth; month++) {
      months += monthlyAccrualFactor(year, month, scheduleMap, workTimeAdjustments);
    }
  }
  return {
    vacationRemaining: Math.round((vacationRemaining + months * monthlyVacationAccrual(weeklyHours)) * 100) / 100,
    rolRemaining: Math.round((rolRemaining + months * monthlyRolAccrual(weeklyHours)) * 100) / 100,
  };
}

// ── Balance computation ──

export interface LeaveBalanceSummary {
  // Vacation (days)
  vacationAccrued: number;
  vacationAccrualAdjust: number;
  vacationUsed: number;
  vacationUsedPast: number;
  vacationFutureHuman: number;
  vacationFuturePredictor: number;
  vacationCarryOver: number;
  vacationRemaining: number;
  vacationToAccrue: number;
  // Residual counting ONLY past (goduto) consumption — ignores future-approved
  // leaves (human or predictor). Drives the "progress to today" dashboard bar
  // and the per-month points of the monte trend chart.
  vacationRemainingAsOfToday: number;
  vacationUsedThisMonth: number;
  // ROL (hours)
  rolAccrued: number;
  rolAccrualAdjust: number;
  rolUsed: number;
  rolUsedPast: number;
  rolFutureHuman: number;
  rolFuturePredictor: number;
  rolCarryOver: number;
  rolRemaining: number;
  rolToAccrue: number;
  rolRemainingAsOfToday: number; // see vacationRemainingAsOfToday
  rolUsedThisMonth: number;
  // Sick
  sickDays: number;
  sickDaysThisMonth: number;
  // Weekly hours
  weeklyHours: number;
  dailyHours: number;
  contractType: string;
}

export interface EmployeeForBalance {
  id: string;
  hireDate: Date | null;
  terminationDate: Date | null;
  contractType: string;
  schedule: Array<ScheduleBlock & { dayOfWeek: number }>;
}

export interface BalanceAdjustments {
  vacationCarryOver: number;
  rolCarryOver: number;
  vacationAccrualAdjust: number;
  rolAccrualAdjust: number;
}

export interface ApprovedLeaveRow {
  type: string;
  startDate: string;
  endDate: string;
  hours: number | null;
  timeSlots: string | null;
  source?: string;
  consumption?: number | null;
  workTimeSnapshot?: string | null;
}

/**
 * Pure (no DB) compute of the leave balance from already-fetched data.
 * Use this when you have many employees' data in memory and want to
 * avoid the per-employee query waterfall. The `now` argument is
 * injectable for deterministic tests.
 */
export function computeLeaveBalanceFromData(
  employee: EmployeeForBalance,
  balance: BalanceAdjustments | null,
  approvedLeaves: ApprovedLeaveRow[],
  year: number,
  now: Date = new Date(),
  /**
   * "Carico commercialista" cutoff: end-of-month string ("YYYY-MM-31") of the
   * latest imported payroll. Ferie/permessi with startDate ≤ this are already
   * baked into the certified residuo (carryOver + adjust) and must NOT be
   * counted again as `used` — counting them double-subtracts (the bug fixed
   * here). `null` = no payroll imported → count every approved leave of the year.
   * Malattia (SICK) is never part of the ferie/permessi carico → always counted.
   */
  cutoffEnd: string | null = null,
  workTimeAdjustments: WorkTimeAdjustmentPeriod[] = [],
): LeaveBalanceSummary {
  const weeklyHours = employee.schedule.length > 0
    ? calcWeeklyHours(employee.schedule)
    : (employee.contractType === "FULL_TIME" ? FULL_TIME_WEEKLY_HOURS : 0);
  const workingDayCount = employee.schedule.filter(hasWorkBlock).length;
  const dailyHours = workingDayCount > 0
    ? Math.round((weeklyHours / workingDayCount) * 100) / 100
    : (CONTRACT_DAILY_HOURS[employee.contractType] ?? CONTRACT_DAILY_HOURS.FULL_TIME);
  const currentYear = now.getFullYear();
  const currentMonth = now.getMonth();
  const scheduleMap = buildWorkingScheduleMap(employee.schedule, employee.contractType);

  const hireDate = employee.hireDate ? new Date(employee.hireDate) : null;
  const terminationDate = employee.terminationDate ? new Date(employee.terminationDate) : null;
  const firstMonth = hireDate && hireDate.getFullYear() === year ? hireDate.getMonth() : 0;
  let lastMonth = year < currentYear ? 11 : year === currentYear ? currentMonth : -1;
  if (hireDate && hireDate.getFullYear() > year) lastMonth = -1;
  if (terminationDate && terminationDate.getFullYear() < year) lastMonth = -1;
  if (terminationDate && terminationDate.getFullYear() === year) {
    lastMonth = Math.min(lastMonth, terminationDate.getMonth());
  }

  const accrualMonths: number[] = [];
  for (let month = firstMonth; month <= lastMonth; month++) accrualMonths.push(month);
  const accrualFactor = accrualMonths.reduce(
    (sum, month) => sum + monthlyAccrualFactor(year, month, scheduleMap, workTimeAdjustments),
    0,
  );

  const vacationAccrued = Math.round(accrualFactor * monthlyVacationAccrual(weeklyHours) * 100) / 100;
  const rolAccrued = Math.round(accrualFactor * monthlyRolAccrual(weeklyHours) * 100) / 100;

  const vacationCarryOver = balance?.vacationCarryOver ?? 0;
  const rolCarryOver = balance?.rolCarryOver ?? 0;
  const vacationAccrualAdjust = balance?.vacationAccrualAdjust ?? 0;
  const rolAccrualAdjust = balance?.rolAccrualAdjust ?? 0;

  const monthStart = `${year}-${String(currentMonth + 1).padStart(2, "0")}-01`;
  const monthEnd = `${year}-${String(currentMonth + 1).padStart(2, "0")}-31`;

  const pad2 = (n: number) => String(n).padStart(2, "0");
  const today = `${now.getFullYear()}-${pad2(now.getMonth() + 1)}-${pad2(now.getDate())}`;

  let vacationUsed = 0;
  let vacationUsedThisMonth = 0;
  let vacationUsedPast = 0;
  let vacationFutureHuman = 0;
  let vacationFuturePredictor = 0;
  let rolUsed = 0;
  let rolUsedThisMonth = 0;
  let rolUsedPast = 0;
  let rolFutureHuman = 0;
  let rolFuturePredictor = 0;
  let sickDays = 0;
  let sickDaysThisMonth = 0;

  for (const leave of approvedLeaves) {
    const type = leave.type as LeaveType;
    const isThisMonth = leave.startDate >= monthStart && leave.startDate <= monthEnd;
    const isPredictor = leave.source === "PREDICTOR";
    const snapshotDays = new Map(
      (parseLeaveWorkTimeSnapshot(leave.workTimeSnapshot)?.days ?? []).map((day) => [day.date, day]),
    );
    const factorOn = (date: string) => snapshotDays.get(date)?.workFactor
      ?? (100 - reductionPercentOn(date, workTimeAdjustments)) / 100;
    const daysBetween = (startDate: string, endDate: string) => Math.round(
      expandToWorkingDays(startDate, endDate, scheduleMap)
        .reduce((sum, date) => sum + factorOn(date), 0) * 100,
    ) / 100;

    // Carico commercialista: ferie/permessi entro il mese di taglio sono già
    // nel residuo certificato → saltali (no doppio conteggio). Malattia esclusa
    // dalla regola (non fa parte del carico ferie/permessi).
    if (cutoffEnd !== null && type !== "SICK" && leave.startDate <= cutoffEnd) continue;

    if (type === "VACATION") {
      const days = leave.consumption ?? daysBetween(leave.startDate, leave.endDate);
      vacationUsed += days;
      if (isThisMonth) vacationUsedThisMonth += days;
      // Past = working days with date ≤ today; future = the remainder.
      let pastDays = 0;
      if (leave.endDate <= today) pastDays = days;
      else if (leave.startDate <= today) pastDays = Math.min(days, daysBetween(leave.startDate, today));
      const futureDays = Math.round(Math.max(0, days - pastDays) * 100) / 100;
      vacationUsedPast += pastDays;
      if (isPredictor) vacationFuturePredictor += futureDays;
      else vacationFutureHuman += futureDays;
    } else if (type === "VACATION_HALF_AM" || type === "VACATION_HALF_PM") {
      const days = leave.consumption ?? Math.round(0.5 * factorOn(leave.startDate) * 100) / 100;
      vacationUsed += days;
      if (isThisMonth) vacationUsedThisMonth += days;
      if (leave.startDate <= today) vacationUsedPast += days;
      else if (isPredictor) vacationFuturePredictor += days;
      else vacationFutureHuman += days;
    } else if (type === "SICK") {
      const days = leave.consumption ?? adjustedCalendarDays(leave.startDate, leave.endDate, workTimeAdjustments);
      sickDays += days;
      if (isThisMonth) sickDaysThisMonth += days;
    } else {
      const hours = leave.consumption ?? adjustedHourlyLeave(type, leave.hours ?? 0, leave.startDate, workTimeAdjustments);
      rolUsed += hours;
      if (isThisMonth) rolUsedThisMonth += hours;
      if (leave.startDate <= today) rolUsedPast += hours;
      else if (isPredictor) rolFuturePredictor += hours;
      else rolFutureHuman += hours;
    }
  }

  const vacationRemaining = Math.round(
    (vacationCarryOver + vacationAccrued + vacationAccrualAdjust - vacationUsed) * 100,
  ) / 100;
  const rolRemaining = Math.round(
    (rolCarryOver + rolAccrued + rolAccrualAdjust - rolUsed) * 100,
  ) / 100;
  const projected = projectYearEndResidual(
    vacationRemaining, rolRemaining, weeklyHours, now, year, terminationDate, scheduleMap, workTimeAdjustments,
  );

  return {
    vacationAccrued,
    vacationAccrualAdjust,
    vacationUsed: Math.round(vacationUsed * 100) / 100,
    vacationUsedPast: Math.round(vacationUsedPast * 100) / 100,
    vacationFutureHuman: Math.round(vacationFutureHuman * 100) / 100,
    vacationFuturePredictor: Math.round(vacationFuturePredictor * 100) / 100,
    vacationCarryOver,
    vacationRemaining,
    vacationToAccrue: Math.round((projected.vacationRemaining - vacationRemaining) * 100) / 100,
    vacationRemainingAsOfToday:
      Math.round(
        (vacationCarryOver + vacationAccrued + vacationAccrualAdjust - vacationUsedPast) * 100
      ) / 100,
    vacationUsedThisMonth: Math.round(vacationUsedThisMonth * 100) / 100,
    rolAccrued,
    rolAccrualAdjust,
    rolUsed: Math.round(rolUsed * 100) / 100,
    rolUsedPast: Math.round(rolUsedPast * 100) / 100,
    rolFutureHuman: Math.round(rolFutureHuman * 100) / 100,
    rolFuturePredictor: Math.round(rolFuturePredictor * 100) / 100,
    rolCarryOver,
    rolRemaining,
    rolToAccrue: Math.round((projected.rolRemaining - rolRemaining) * 100) / 100,
    rolRemainingAsOfToday:
      Math.round(
        (rolCarryOver + rolAccrued + rolAccrualAdjust - rolUsedPast) * 100
      ) / 100,
    rolUsedThisMonth: Math.round(rolUsedThisMonth * 100) / 100,
    sickDays,
    sickDaysThisMonth,
    weeklyHours,
    dailyHours,
    contractType: employee.contractType,
  };
}
