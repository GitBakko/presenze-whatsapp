import { describe, expect, it } from "vitest";
import {
  adjustedCalendarDays,
  adjustedHourlyLeave,
  adjustedWorkingDays,
  dailyWorkTime,
  effectiveContractMinutes,
  isValidDateString,
  monthlyAccrualFactor,
  validateWorkTimeAdjustments,
} from "./work-time-adjustments";

const FULL_TIME = new Map([1, 2, 3, 4, 5].map((day) => [day, {}]));
const cassa50 = [{ startDate: "2026-06-01", endDate: "2026-06-30", reductionPercent: 50 }];

describe("work time adjustments", () => {
  it("keeps the contractual schedule unchanged outside a reduction", () => {
    expect(effectiveContractMinutes(480, "2026-05-31", cassa50)).toBe(480);
    expect(monthlyAccrualFactor(2026, 4, FULL_TIME, cassa50)).toBe(1);
  });

  it("rounds effective minutes and exposes a daily snapshot", () => {
    expect(dailyWorkTime("2026-06-15", 245, cassa50)).toEqual({
      date: "2026-06-15",
      reductionPercent: 50,
      contractMinutes: 245,
      effectiveMinutes: 123,
      workFactor: 123 / 245,
    });
  });

  it("scales full vacation days by the daily reduction", () => {
    expect(adjustedWorkingDays("2026-06-01", "2026-06-05", FULL_TIME, cassa50)).toBe(2);
  });

  it("supports half-day vacation consumption", () => {
    expect(adjustedWorkingDays("2026-06-01", "2026-06-01", FULL_TIME, cassa50) * 0.5).toBe(0.25);
  });

  it("excludes weekends and Italian holidays before applying the reduction", () => {
    expect(adjustedWorkingDays("2026-06-01", "2026-06-07", FULL_TIME, cassa50)).toBe(2);
  });

  it("treats a 100% reduction as non-working with no consumption", () => {
    const cassa100 = [{ startDate: "2026-06-01", endDate: "2026-06-30", reductionPercent: 100 }];
    expect(adjustedWorkingDays("2026-06-01", "2026-06-05", FULL_TIME, cassa100)).toBe(0);
    expect(monthlyAccrualFactor(2026, 5, FULL_TIME, cassa100)).toBe(0);
  });

  it("proportions accrual only for the affected days of a partial month", () => {
    const firstWeek50 = [{ startDate: "2026-06-01", endDate: "2026-06-05", reductionPercent: 50 }];
    const workingDaysInJune = 21;
    expect(monthlyAccrualFactor(2026, 5, FULL_TIME, firstWeek50)).toBeCloseTo((workingDaysInJune - 2) / workingDaysInJune);
  });

  it("does not scale ROL hours but scales special paid leave", () => {
    expect(adjustedHourlyLeave("ROL", 2, "2026-06-15", cassa50)).toBe(2);
    expect(adjustedHourlyLeave("MEDICAL_VISIT", 2, "2026-06-15", cassa50)).toBe(1);
  });

  it("scales sickness on calendar days consistently with existing balances", () => {
    expect(adjustedCalendarDays("2026-06-01", "2026-06-03", cassa50)).toBe(1.5);
  });

  it("accepts real leap days and rejects impossible calendar dates", () => {
    expect(isValidDateString("2028-02-29")).toBe(true);
    expect(isValidDateString("2000-02-29")).toBe(true);
    expect(isValidDateString("2026-02-28")).toBe(true);
    expect(isValidDateString("2026-02-29")).toBe(false);
    expect(isValidDateString("1900-02-29")).toBe(false);
    expect(isValidDateString("2026-00-01")).toBe(false);
    expect(isValidDateString("2026-13-01")).toBe(false);
    expect(isValidDateString("2026-99-99")).toBe(false);
    expect(isValidDateString("2026-04-31")).toBe(false);
    expect(isValidDateString("2026-06-00")).toBe(false);
    expect(isValidDateString("2026-6-01")).toBe(false);
  });

  it("rejects impossible dates in either endpoint of an adjustment", () => {
    expect(validateWorkTimeAdjustments([{ startDate: "2026-02-29", endDate: "2026-03-01", reductionPercent: 50 }])).toBe("Date non valide");
    expect(validateWorkTimeAdjustments([{ startDate: "2028-02-01", endDate: "2028-02-30", reductionPercent: 50 }])).toBe("Date non valide");
    expect(validateWorkTimeAdjustments([{ startDate: "2028-02-28", endDate: "2028-02-29", reductionPercent: 50 }])).toBeNull();
  });

  it("rejects invalid ranges, percentages and overlapping periods", () => {
    expect(validateWorkTimeAdjustments([{ startDate: "2026-06-10", endDate: "2026-06-01", reductionPercent: 50 }])).toMatch("Intervallo");
    expect(validateWorkTimeAdjustments([{ startDate: "2026-06-01", endDate: "2026-06-10", reductionPercent: 0 }])).toMatch("tra 1%");
    expect(validateWorkTimeAdjustments([
      { startDate: "2026-06-01", endDate: "2026-06-10", reductionPercent: 50 },
      { startDate: "2026-06-10", endDate: "2026-06-20", reductionPercent: 25 },
    ])).toMatch("sovrapporsi");
  });
});
