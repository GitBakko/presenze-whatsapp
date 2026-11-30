import { beforeEach, describe, expect, it, vi } from "vitest";
import { GET as getRecords } from "./records/route";
import { GET as getAttendance } from "./attendance/route";
import { GET as getLeaves, POST as postLeave } from "./leaves/route";
import { POST as previewDays } from "./leaves/preview-days/route";
import { GET as getBalance } from "./leaves/balance/[employeeId]/route";
import { GET as getEmployee } from "./employees/[id]/route";
import { computeLeaveBalance } from "@/lib/leaves/balance-service";

const h = vi.hoisted(() => ({
  checkAuthAny: vi.fn(),
  resolveEmployeeId: vi.fn(),
  findRecords: vi.fn(),
  countRecords: vi.fn(),
  findLeaves: vi.fn(),
  findEmployee: vi.fn(),
}));

vi.mock("@/lib/auth-guard", () => ({
  checkAuth: vi.fn(),
  checkAuthAny: h.checkAuthAny,
  isAuthUser: (result: unknown) => !(result instanceof Response),
  resolveEmployeeId: h.resolveEmployeeId,
}));
vi.mock("@/lib/auth", () => ({ auth: vi.fn() }));
vi.mock("@/lib/db", () => ({
  prisma: {
    attendanceRecord: { findMany: h.findRecords, count: h.countRecords },
    leaveRequest: { findMany: h.findLeaves },
    employee: { findFirst: h.findEmployee },
    employeeSchedule: { findMany: vi.fn() },
    workTimeAdjustment: { findMany: vi.fn() },
    anomaly: { findMany: vi.fn() },
  },
  getTenantId: vi.fn(() => "tenant-a"),
}));
vi.mock("@/lib/leaves/balance-service", () => ({ computeLeaveBalance: vi.fn() }));

function request(path: string, body?: unknown) {
  return new Request(`http://localhost${path}`, {
    method: body === undefined ? "GET" : "POST",
    headers: body === undefined ? undefined : { "content-type": "application/json" },
    body: body === undefined ? undefined : JSON.stringify(body),
  }) as never;
}

beforeEach(() => {
  vi.clearAllMocks();
  h.checkAuthAny.mockResolvedValue({
    id: "user-1",
    role: "EMPLOYEE",
    active: true,
    employeeId: null,
    activeTenantId: "tenant-a",
    tenantRole: "EMPLOYEE",
    platformRole: "USER",
  });
  h.resolveEmployeeId.mockResolvedValue(null);
});

describe("employee routes without a linked employee", () => {
  it("records GET returns 403 without querying attendance", async () => {
    const response = await getRecords(request("/api/records?employeeId=another-employee"));
    expect(response.status).toBe(403);
    expect(h.findRecords).not.toHaveBeenCalled();
  });

  it("attendance GET returns 403 without querying attendance", async () => {
    const response = await getAttendance(request("/api/attendance?employeeId=another-employee"));
    expect(response.status).toBe(403);
    expect(h.findRecords).not.toHaveBeenCalled();
  });

  it("leaves GET returns 403 without querying leave requests", async () => {
    const response = await getLeaves(request("/api/leaves?employeeId=another-employee"));
    expect(response.status).toBe(403);
    expect(h.findLeaves).not.toHaveBeenCalled();
  });

  it("leaves POST returns 403 instead of turning the missing id into a validation error", async () => {
    const response = await postLeave(request("/api/leaves", { employeeId: "another-employee" }));
    expect(response.status).toBe(403);
    expect(h.findEmployee).not.toHaveBeenCalled();
  });

  it("preview-days POST returns 403 before loading the requested employee", async () => {
    const response = await previewDays(request("/api/leaves/preview-days", {
      employeeId: "another-employee",
      startDate: "2026-12-01",
      endDate: "2026-12-01",
      type: "VACATION",
    }));
    expect(response.status).toBe(403);
    expect(h.findEmployee).not.toHaveBeenCalled();
  });

  it("balance GET returns 403 without computing another employee's balance", async () => {
    const response = await getBalance(request("/api/leaves/balance/another-employee"), {
      params: Promise.resolve({ employeeId: "another-employee" }),
    });
    expect(response.status).toBe(403);
    expect(computeLeaveBalance).not.toHaveBeenCalled();
  });

  it("employee GET returns 403 without loading the requested profile", async () => {
    const response = await getEmployee(request("/api/employees/another-employee"), {
      params: Promise.resolve({ id: "another-employee" }),
    });
    expect(response.status).toBe(403);
    expect(h.findEmployee).not.toHaveBeenCalled();
  });
});
