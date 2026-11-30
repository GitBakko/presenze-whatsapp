import { beforeEach, describe, expect, it, vi } from "vitest";
import { auth } from "./auth";
import { getUnscopedPrisma } from "./db";
import { enterTenantContext } from "./tenant-context";
import { checkAuth, checkAuthAny, resolveEmployeeId, type AuthUser } from "./auth-guard";

vi.mock("./auth", () => ({ auth: vi.fn() }));
vi.mock("./db", () => ({ getUnscopedPrisma: vi.fn() }));
vi.mock("./tenant-context", () => ({ enterTenantContext: vi.fn() }));

const mockedAuth = auth as unknown as ReturnType<typeof vi.fn>;
const mockedDb = vi.mocked(getUnscopedPrisma);

function session(overrides: Partial<AuthUser> = {}): { user: AuthUser } {
  return {
    user: {
      id: "user-1",
      email: "user@example.com",
      name: "User",
      role: "EMPLOYEE",
      active: true,
      employeeId: null,
      activeTenantId: "tenant-a",
      tenantRole: "EMPLOYEE",
      platformRole: "USER",
      ...overrides,
    } as AuthUser,
  };
}

beforeEach(() => {
  vi.clearAllMocks();
});

describe("tenant auth guard", () => {
  it("returns 401 without a session", async () => {
    mockedAuth.mockResolvedValue(null);
    const result = await checkAuthAny();
    expect(result).toBeInstanceOf(Response);
    expect((result as Response).status).toBe(401);
  });

  it("returns 403 for an inactive account", async () => {
    mockedAuth.mockResolvedValue(session({ active: false }));
    const result = await checkAuthAny();
    expect(result).toBeInstanceOf(Response);
    expect((result as Response).status).toBe(403);
  });

  it("returns 403 when the tenant membership is missing", async () => {
    mockedAuth.mockResolvedValue(session());
    mockedDb.mockReturnValue({ tenantMembership: { findFirst: vi.fn().mockResolvedValue(null) } } as never);
    const result = await checkAuthAny();
    expect(result).toBeInstanceOf(Response);
    expect((result as Response).status).toBe(403);
    expect(enterTenantContext).not.toHaveBeenCalled();
  });

  it("uses the fresh membership role, employeeId and tenant context", async () => {
    mockedAuth.mockResolvedValue(session());
    mockedDb.mockReturnValue({
      tenantMembership: { findFirst: vi.fn().mockResolvedValue({ role: "ADMIN", employeeId: "employee-1" }) },
    } as never);
    const result = await checkAuthAny();
    expect(result).not.toBeInstanceOf(Response);
    expect((result as AuthUser).tenantRole).toBe("ADMIN");
    expect((result as AuthUser).role).toBe("ADMIN");
    expect((result as AuthUser).employeeId).toBe("employee-1");
    expect(enterTenantContext).toHaveBeenCalledWith("tenant-a");
    expect(await checkAuth()).toBeNull();
  });

  it("allows root only with an active tenant and keeps the admin role", async () => {
    const rootSession = session({ platformRole: "ROOT", role: "EMPLOYEE", employeeId: "stale-employee" });
    mockedAuth.mockResolvedValue(rootSession);
    const findTenant = vi.fn().mockResolvedValue({ id: "tenant-a" });
    mockedDb.mockReturnValue({ tenant: { findFirst: findTenant } } as never);

    expect(await checkAuth()).toBeNull();
    expect(rootSession.user.role).toBe("ADMIN");
    expect(rootSession.user.tenantRole).toBe("OWNER");
    expect(rootSession.user.employeeId).toBeNull();
    expect(findTenant).toHaveBeenCalledWith({
      where: { id: "tenant-a", status: "ACTIVE" },
      select: { id: true },
    });
  });

  it("rejects root when the selected tenant is not active", async () => {
    mockedAuth.mockResolvedValue(session({ platformRole: "ROOT", role: "ADMIN" }));
    mockedDb.mockReturnValue({ tenant: { findFirst: vi.fn().mockResolvedValue(null) } } as never);

    const result = await checkAuthAny();
    expect(result).toBeInstanceOf(Response);
    expect((result as Response).status).toBe(403);
  });

  it("rejects a non-admin tenant role", async () => {
    mockedAuth.mockResolvedValue(session());
    mockedDb.mockReturnValue({
      tenantMembership: { findFirst: vi.fn().mockResolvedValue({ role: "VIEWER", employeeId: null }) },
    } as never);
    const result = await checkAuth();
    expect(result).toBeInstanceOf(Response);
    expect((result as Response).status).toBe(403);
  });

  it("does not let a stale global admin role override an employee membership", async () => {
    mockedAuth.mockResolvedValue(session({ role: "ADMIN", employeeId: "stale-employee" }));
    mockedDb.mockReturnValue({
      tenantMembership: { findFirst: vi.fn().mockResolvedValue({ role: "VIEWER", employeeId: "employee-2" }) },
    } as never);

    const result = await checkAuthAny();
    expect(result).not.toBeInstanceOf(Response);
    expect((result as AuthUser).role).toBe("EMPLOYEE");
    expect((result as AuthUser).employeeId).toBe("employee-2");
    expect(await checkAuth()).toBeInstanceOf(Response);
  });

  it("resolves employeeId from the fresh membership", async () => {
    mockedDb.mockReturnValue({
      tenantMembership: { findFirst: vi.fn().mockResolvedValue({ employeeId: "employee-1" }) },
    } as never);
    const user = session().user;
    expect(await resolveEmployeeId(user)).toBe("employee-1");
  });
});
