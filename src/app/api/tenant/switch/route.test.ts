import { beforeEach, describe, expect, it, vi } from "vitest";
import { POST } from "./route";
import { checkAuthAny } from "@/lib/auth-guard";
import { unstable_update } from "@/lib/auth";
import { getUnscopedPrisma } from "@/lib/db";

vi.mock("@/lib/auth-guard", () => ({
  checkAuthAny: vi.fn(),
  isAuthUser: (result: unknown) => !(result instanceof Response),
}));
vi.mock("@/lib/auth", () => ({ unstable_update: vi.fn() }));
vi.mock("@/lib/db", () => ({ getUnscopedPrisma: vi.fn() }));

const mockedCheckAuth = vi.mocked(checkAuthAny);
const mockedUpdate = vi.mocked(unstable_update);
const mockedDb = vi.mocked(getUnscopedPrisma);

function request(tenantId: string) {
  return new Request("http://localhost/api/tenant/switch", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ tenantId }),
  }) as never;
}

beforeEach(() => {
  vi.clearAllMocks();
  mockedUpdate.mockResolvedValue(null);
});

describe("POST /api/tenant/switch", () => {
  it("updates only the active tenant after validating the membership", async () => {
    mockedCheckAuth.mockResolvedValue({
      id: "user-1",
      platformRole: "USER",
      activeTenantId: "tenant-a",
    } as never);
    mockedDb.mockReturnValue({
      tenant: { findFirst: vi.fn().mockResolvedValue({ id: "tenant-b" }) },
      tenantMembership: {
        findFirst: vi.fn().mockResolvedValue({ role: "ADMIN", employeeId: "employee-1" }),
      },
    } as never);

    const response = await POST(request("tenant-b"));

    expect(response.status).toBe(200);
    expect(mockedUpdate).toHaveBeenCalledWith({ user: { activeTenantId: "tenant-b" } });
  });

  it("updates only the active tenant for root", async () => {
    mockedCheckAuth.mockResolvedValue({
      id: "root-1",
      platformRole: "ROOT",
      activeTenantId: "tenant-a",
    } as never);
    mockedDb.mockReturnValue({
      tenant: { findFirst: vi.fn().mockResolvedValue({ id: "tenant-b" }) },
    } as never);

    const response = await POST(request("tenant-b"));

    expect(response.status).toBe(200);
    expect(mockedUpdate).toHaveBeenCalledWith({ user: { activeTenantId: "tenant-b" } });
  });
});
