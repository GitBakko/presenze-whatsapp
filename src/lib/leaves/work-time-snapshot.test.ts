import { describe, expect, it } from "vitest";
import { buildLeaveWorkTimeData, hourlyLeaveExceedsEffectiveMinutes } from "./work-time-snapshot";

const employee = {
  contractType: "FULL_TIME",
  schedule: [1, 2, 3, 4, 5].map((dayOfWeek) => ({
    dayOfWeek,
    block1Start: "09:00",
    block1End: "13:00",
    block2Start: "14:00",
    block2End: "18:00",
  })),
};
const june50 = [{ startDate: "2026-06-01", endDate: "2026-06-30", reductionPercent: 50 }];

describe("leave work-time snapshots", () => {
  it("stores daily minutes and proportional full-day consumption", () => {
    const result = buildLeaveWorkTimeData({
      type: "VACATION", startDate: "2026-06-01", endDate: "2026-06-05", employee, workTimeAdjustments: june50,
    });
    expect(result.contractMinutes).toBe(2400);
    expect(result.effectiveMinutes).toBe(1200);
    expect(result.consumption).toBe(2);
    expect(JSON.parse(result.workTimeSnapshot).days).toHaveLength(5);
  });

  it("stores half-day consumption and preserves ROL hours", () => {
    const half = buildLeaveWorkTimeData({
      type: "VACATION_HALF_AM", startDate: "2026-06-08", endDate: "2026-06-08", employee, workTimeAdjustments: june50,
    });
    const rol = buildLeaveWorkTimeData({
      type: "ROL", startDate: "2026-06-08", endDate: "2026-06-08", hours: 2, employee, workTimeAdjustments: june50,
    });
    expect(half.consumption).toBe(0.25);
    expect(rol.consumption).toBe(2);
  });

  it("limits ROL to effective minutes, including a 100% reduction", () => {
    const rol = buildLeaveWorkTimeData({
      type: "ROL", startDate: "2026-06-08", endDate: "2026-06-08", hours: 5, employee, workTimeAdjustments: june50,
    });
    expect(hourlyLeaveExceedsEffectiveMinutes("ROL", 5, rol.workTimeSnapshot)).toBe(true);
    expect(hourlyLeaveExceedsEffectiveMinutes("ROL", 4, rol.workTimeSnapshot)).toBe(false);
    const fullReduction = buildLeaveWorkTimeData({
      type: "ROL", startDate: "2026-06-08", endDate: "2026-06-08", hours: 1, employee,
      workTimeAdjustments: [{ startDate: "2026-06-01", endDate: "2026-06-30", reductionPercent: 100 }],
    });
    expect(hourlyLeaveExceedsEffectiveMinutes("ROL", 1, fullReduction.workTimeSnapshot)).toBe(true);
  });
});
