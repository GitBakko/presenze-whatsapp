import { beforeEach, describe, expect, it, vi } from "vitest";

const h = vi.hoisted(() => ({
  create: vi.fn(),
  update: vi.fn(),
  delete: vi.fn(),
}));

vi.mock("@/lib/auth-guard", () => ({
  checkAuth: vi.fn().mockResolvedValue(null),
  checkAuthAny: vi.fn().mockResolvedValue({ id: "admin-1" }),
  isAuthUser: () => true,
}));

vi.mock("@/lib/work-time-adjustments-service", () => ({
  createWorkTimeAdjustment: h.create,
  updateWorkTimeAdjustment: h.update,
  deleteWorkTimeAdjustment: h.delete,
  WorkTimeAdjustmentError: class extends Error {},
}));

import { POST } from "@/app/api/employees/[id]/work-time-adjustments/route";
import { DELETE, PUT } from "@/app/api/work-time-adjustments/[id]/route";

function request(method: "POST" | "PUT" | "DELETE", body: unknown): import("next/server").NextRequest {
  return new Request("http://localhost/api/work-time-adjustments", {
    method,
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  }) as unknown as import("next/server").NextRequest;
}

const validPeriod = {
  startDate: "2028-02-28",
  endDate: "2028-02-29",
  reductionPercent: 50,
};

describe("work time adjustment API date validation", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    h.create.mockResolvedValue({ id: "a1" });
    h.update.mockResolvedValue({ id: "a1" });
    h.delete.mockResolvedValue({ id: "a1" });
  });

  it("POST rejects a syntactically valid but impossible date", async () => {
    const response = await POST(
      request("POST", { ...validPeriod, startDate: "2026-99-99" }),
      { params: Promise.resolve({ id: "e1" }) },
    );

    expect(response.status).toBe(400);
    await expect(response.json()).resolves.toEqual({ error: "Dati del periodo non validi" });
    expect(h.create).not.toHaveBeenCalled();
  });

  it("PUT rejects a non-leap-year 29 February", async () => {
    const response = await PUT(
      request("PUT", { ...validPeriod, startDate: "2026-02-29", endDate: "2026-03-01", version: 1 }),
      { params: Promise.resolve({ id: "a1" }) },
    );

    expect(response.status).toBe(400);
    expect(h.update).not.toHaveBeenCalled();
  });

  it("POST and PUT accept a real leap day", async () => {
    const postResponse = await POST(request("POST", validPeriod), { params: Promise.resolve({ id: "e1" }) });
    const putResponse = await PUT(
      request("PUT", { ...validPeriod, version: 1 }),
      { params: Promise.resolve({ id: "a1" }) },
    );

    expect(postResponse.status).toBe(201);
    expect(putResponse.status).toBe(200);
    expect(h.create).toHaveBeenCalledWith("e1", validPeriod, "admin-1");
    expect(h.update).toHaveBeenCalledWith("a1", validPeriod, 1, "admin-1", undefined);
  });

  it("DELETE validates version and forwards the optional reason", async () => {
    const invalid = await DELETE(request("DELETE", { version: 0 }), { params: Promise.resolve({ id: "a1" }) });
    expect(invalid.status).toBe(400);
    expect(h.delete).not.toHaveBeenCalled();

    const response = await DELETE(
      request("DELETE", { version: 2, reason: "Inserimento errato" }),
      { params: Promise.resolve({ id: "a1" }) },
    );
    expect(response.status).toBe(200);
    expect(h.delete).toHaveBeenCalledWith("a1", 2, "admin-1", "Inserimento errato");
  });
});
