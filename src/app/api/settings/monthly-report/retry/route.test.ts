import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

const checkAuth = vi.hoisted(() => vi.fn());
const findFirst = vi.hoisted(() => vi.fn());
const retry = vi.hoisted(() => vi.fn());
vi.mock("@/lib/auth-guard", () => ({ checkAuth }));
vi.mock("@/lib/db", () => ({ prisma: { tenantMembership: { findFirst } } }));
vi.mock("@/lib/monthly-report-worker", () => ({ retryMonthlyReportRecipient: retry }));

import { POST } from "./route";

function request(userId: string) {
  return new NextRequest("http://localhost/api/settings/monthly-report/retry", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ userId }),
  });
}

beforeEach(() => {
  vi.clearAllMocks();
  checkAuth.mockResolvedValue(null);
});

describe("monthly report recipient retry", () => {
  it("rejects a recipient outside the active tenant", async () => {
    findFirst.mockResolvedValue(null);
    const response = await POST(request("other-user"));
    expect(response.status).toBe(404);
    expect(retry).not.toHaveBeenCalled();
  });

  it("retries an eligible recipient", async () => {
    findFirst.mockResolvedValue({ userId: "admin-b" });
    retry.mockResolvedValue(1);
    const response = await POST(request("admin-b"));

    expect(response.status).toBe(200);
    expect(retry).toHaveBeenCalledWith("admin-b");
    expect(await response.json()).toEqual({ ok: true, sentTo: 1 });
  });
});
