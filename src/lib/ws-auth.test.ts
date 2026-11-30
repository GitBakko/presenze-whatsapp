import { beforeEach, describe, expect, it, vi } from "vitest";
import type { IncomingMessage } from "http";
import { decode } from "next-auth/jwt";
import { getUnscopedPrisma } from "./db";
import { authenticateWsRequest } from "./ws-auth";

vi.hoisted(() => {
  process.env.NEXTAUTH_SECRET = "ws-auth-test-secret";
});
vi.mock("next-auth/jwt", () => ({ decode: vi.fn() }));
vi.mock("./db", () => ({ getUnscopedPrisma: vi.fn() }));

const mockedDecode = vi.mocked(decode);
const mockedDb = vi.mocked(getUnscopedPrisma);

function request(): IncomingMessage {
  return { headers: { cookie: "authjs.session-token=session-token" } } as IncomingMessage;
}

beforeEach(() => {
  vi.clearAllMocks();
});

describe("WebSocket authentication", () => {
  it("uses the active membership instead of role and employeeId from the JWT", async () => {
    mockedDecode.mockResolvedValue({
      id: "user-1",
      active: true,
      activeTenantId: "tenant-a",
      platformRole: "USER",
      role: "ADMIN",
      tenantRole: "OWNER",
      employeeId: "forged-employee",
    });
    const findMembership = vi.fn().mockResolvedValue({ role: "VIEWER", employeeId: "employee-db" });
    mockedDb.mockReturnValue({ tenantMembership: { findFirst: findMembership } } as never);

    const result = await authenticateWsRequest(request());

    expect(result).toMatchObject({
      id: "user-1",
      role: "EMPLOYEE",
      employeeId: "employee-db",
      activeTenantId: "tenant-a",
      tenantRole: "VIEWER",
      platformRole: "USER",
    });
    expect(findMembership).toHaveBeenCalledWith({
      where: {
        tenantId: "tenant-a",
        userId: "user-1",
        active: true,
        tenant: { status: "ACTIVE" },
      },
      select: { role: true, employeeId: true },
    });
  });

  it("rejects a valid JWT without an active membership", async () => {
    mockedDecode.mockResolvedValue({
      id: "user-1",
      active: true,
      activeTenantId: "tenant-a",
      platformRole: "USER",
      role: "ADMIN",
      tenantRole: "ADMIN",
    });
    mockedDb.mockReturnValue({
      tenantMembership: { findFirst: vi.fn().mockResolvedValue(null) },
    } as never);

    expect(await authenticateWsRequest(request())).toBeNull();
  });

  it("allows root only when the selected tenant is active", async () => {
    mockedDecode.mockResolvedValue({
      id: "root-1",
      active: true,
      activeTenantId: "tenant-a",
      platformRole: "ROOT",
      role: "EMPLOYEE",
      employeeId: "forged-employee",
    });
    const findTenant = vi.fn().mockResolvedValue({ id: "tenant-a" });
    mockedDb.mockReturnValue({ tenant: { findFirst: findTenant } } as never);

    expect(await authenticateWsRequest(request())).toMatchObject({
      role: "ADMIN",
      tenantRole: "OWNER",
      employeeId: null,
      activeTenantId: "tenant-a",
    });
    expect(findTenant).toHaveBeenCalledWith({
      where: { id: "tenant-a", status: "ACTIVE" },
      select: { id: true },
    });

    findTenant.mockResolvedValue(null);
    expect(await authenticateWsRequest(request())).toBeNull();
  });
});
