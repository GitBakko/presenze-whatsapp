import ExcelJS from "exceljs";
import { beforeEach, describe, expect, it, vi } from "vitest";

const h = vi.hoisted(() => ({
  employeeFindMany: vi.fn(),
  attendanceFindMany: vi.fn(),
  scheduleFindMany: vi.fn(),
  adjustmentFindMany: vi.fn(),
  leaveFindMany: vi.fn(),
}));

vi.mock("./db", () => ({
  prisma: {
    employee: { findMany: h.employeeFindMany },
    attendanceRecord: { findMany: h.attendanceFindMany },
    employeeSchedule: { findMany: h.scheduleFindMany },
    workTimeAdjustment: { findMany: h.adjustmentFindMany },
    leaveRequest: { findMany: h.leaveFindMany },
  },
}));

import { buildPresenzeMonthData, generatePresenzeXlsx } from "./excel-presenze";

const employee = {
  id: "e1",
  name: "Mario Rossi",
  displayName: "Rossi Mario",
  contractType: "FULL_TIME",
  hireDate: null,
  terminationDate: null,
};

const schedule = {
  employeeId: "e1",
  dayOfWeek: 1,
  block1Start: "08:00",
  block1End: "12:00",
  block2Start: "13:00",
  block2End: "17:00",
};

function adjustment(reductionPercent: number) {
  return { employeeId: "e1", startDate: "2026-06-01", endDate: "2026-06-01", reductionPercent };
}

function leave(type: string) {
  return {
    employeeId: "e1",
    type,
    hours: null,
    consumption: null,
    status: "APPROVED",
    startDate: "2026-06-01",
    endDate: "2026-06-01",
  };
}

async function buildLeaveDay(type: string, reductionPercent?: number, withSchedule = true, contractType = "FULL_TIME") {
  h.employeeFindMany.mockResolvedValue([{ ...employee, contractType }]);
  h.attendanceFindMany.mockResolvedValue([]);
  h.scheduleFindMany.mockResolvedValue(withSchedule
    ? [contractType === "PART_TIME" ? { ...schedule, block2Start: null, block2End: null } : schedule]
    : []);
  h.adjustmentFindMany.mockResolvedValue(reductionPercent === undefined ? [] : [adjustment(reductionPercent)]);
  h.leaveFindMany.mockResolvedValue([leave(type)]);

  const data = await buildPresenzeMonthData(2026, 6);
  return data.employees[0];
}

describe("buildPresenzeMonthData — work time adjustments", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it.each([
    { type: "VACATION", withSchedule: true },
    { type: "VACATION_HALF_AM", withSchedule: true },
    { type: "VACATION", withSchedule: false },
  ])("charges no $type consumption at 100% (schedule: $withSchedule)", async ({ type, withSchedule }) => {
    const result = await buildLeaveDay(type, 100, withSchedule);

    expect(result.days.get(1)).toEqual({ oreOrdinario: null, oreFuoriSede: 0 });
    expect(result.scheduledHoursPerDay.has(1)).toBe(false);
    expect(result.classifications.get(1)).toMatchObject({
      status: "non_working",
      leaveHours: 0,
      rawEffectiveHours: 0,
      dailyCapHours: 0,
      exceedsDailyCap: false,
    });
  });

  it.each([
    { type: "VACATION", expected: 4 },
    { type: "VACATION_HALF_AM", expected: 2 },
  ])("proportions $type consumption at 50%", async ({ type, expected }) => {
    const result = await buildLeaveDay(type, 50);

    expect(result.days.get(1)).toEqual({ oreOrdinario: null, oreFuoriSede: expected });
    expect(result.classifications.get(1)).toMatchObject({
      leaveHours: expected,
      rawEffectiveHours: expected,
      dailyCapHours: 4,
      exceedsDailyCap: false,
    });
  });

  it.each([
    { type: "VACATION", expected: 8 },
    { type: "VACATION_HALF_AM", expected: 4 },
  ])("keeps $type consumption unchanged without adjustments", async ({ type, expected }) => {
    const result = await buildLeaveDay(type);

    expect(result.days.get(1)).toEqual({ oreOrdinario: null, oreFuoriSede: expected });
    expect(result.classifications.get(1)).toMatchObject({
      leaveHours: expected,
      rawEffectiveHours: expected,
      dailyCapHours: 8,
      exceedsDailyCap: false,
    });
  });

  it.each([
    { type: "VACATION", reductionPercent: undefined, expected: 4 },
    { type: "VACATION_HALF_AM", reductionPercent: undefined, expected: 4 },
    { type: "VACATION", reductionPercent: 50, expected: 2 },
    { type: "VACATION_HALF_AM", reductionPercent: 50, expected: 2 },
  ])("keeps part-time $type proportional to its four-hour schedule ($reductionPercent%)", async ({ type, reductionPercent, expected }) => {
    const result = await buildLeaveDay(type, reductionPercent, true, "PART_TIME");

    expect(result.days.get(1)).toEqual({ oreOrdinario: null, oreFuoriSede: expected });
    expect(result.classifications.get(1)).toMatchObject({
      leaveHours: expected,
      rawEffectiveHours: expected,
      dailyCapHours: expected,
      exceedsDailyCap: false,
    });
  });

  it("writes zero leave consumption to the XLSX at 100%", async () => {
    const result = await buildLeaveDay("VACATION", 100);
    const buffer = await generatePresenzeXlsx({ year: 2026, month: 6, employees: [result] });
    const workbook = new ExcelJS.Workbook();
    await workbook.xlsx.load(buffer as unknown as ArrayBuffer);

    expect(workbook.getWorksheet("Foglio1")?.getCell(4, 3).value).toBe(0);
  });

  it("does not restore the 8-hour overtime threshold on a fully reduced day", async () => {
    const records = [
      { employeeId: "e1", date: "2026-06-01", type: "ENTRY", declaredTime: "08:00", messageTime: "08:00", employee },
      { employeeId: "e1", date: "2026-06-01", type: "EXIT", declaredTime: "16:00", messageTime: "16:00", employee },
    ];
    const originalRecords = structuredClone(records);
    h.employeeFindMany.mockResolvedValue([employee]);
    h.attendanceFindMany.mockResolvedValue(records);
    h.scheduleFindMany.mockResolvedValue([schedule]);
    h.adjustmentFindMany.mockResolvedValue([adjustment(100)]);
    h.leaveFindMany.mockResolvedValue([]);

    const data = await buildPresenzeMonthData(2026, 6);

    expect(data.employees[0].days.get(1)).toEqual({ oreOrdinario: 0, oreFuoriSede: null });
    expect(data.employees[0].straordinari).toBe(8);
    expect(records).toEqual(originalRecords);
  });
});
