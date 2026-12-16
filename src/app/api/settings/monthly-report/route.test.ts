import { beforeEach, describe, expect, it, vi } from "vitest";

const checkAuth = vi.hoisted(() => vi.fn());
const findFirst = vi.hoisted(() => vi.fn());
const findMany = vi.hoisted(() => vi.fn());
const findMemberships = vi.hoisted(() => vi.fn());
vi.mock("@/lib/auth-guard", () => ({ checkAuth }));
vi.mock("@/lib/db", () => ({
  prisma: {
    appSetting: { findFirst, findMany },
    tenantMembership: { findMany: findMemberships },
  },
  getRequestTenantId: async () => "tenant-a",
}));

import { GET } from "./route";

beforeEach(() => {
  vi.clearAllMocks();
  checkAuth.mockResolvedValue(null);
  findFirst.mockResolvedValue(null);
  findMemberships.mockResolvedValue([{ user: { id: "admin-a", email: "admin.a@example.local", name: "Admin A" } }]);
});

describe("monthly report settings", () => {
  it("returns recipient delivery history", async () => {
    findMany.mockResolvedValue([
      { key: "monthlyReportStatus-admin-a", value: JSON.stringify({ lastAttemptAt: "2026-12-04T10:00:00Z", lastSuccessAt: null, lastError: "Invio non riuscito" }) },
    ]);

    const response = await GET();
    const body = await response.json();
    expect(body.recipients).toHaveLength(1);
    expect(body.recipients[0]).toMatchObject({
      id: "admin-a",
      deliveredThisMonth: false,
      lastAttemptAt: "2026-12-04T10:00:00Z",
      lastSuccessAt: null,
      lastError: "Invio non riuscito",
    });
  });
});
