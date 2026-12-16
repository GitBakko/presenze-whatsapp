import { beforeEach, describe, expect, it, vi } from "vitest";
import type { JWT } from "next-auth/jwt";
import { getUnscopedPrisma } from "./db";
import { jwtCallback } from "./auth";

vi.mock("next-auth", () => ({
  default: vi.fn(() => ({
    handlers: {},
    signIn: vi.fn(),
    signOut: vi.fn(),
    auth: vi.fn(),
    unstable_update: vi.fn(),
  })),
}));
vi.mock("next-auth/providers/credentials", () => ({ default: vi.fn((config) => config) }));
vi.mock("./db", () => ({ getUnscopedPrisma: vi.fn() }));

const mockedDb = vi.mocked(getUnscopedPrisma);

function token(overrides: Partial<JWT> = {}): JWT {
  return {
    id: "user-1",
    role: "EMPLOYEE",
    active: true,
    employeeId: "employee-a",
    activeTenantId: "tenant-a",
    tenantRole: "EMPLOYEE",
    platformRole: "USER",
    mustChangePassword: false,
    ...overrides,
  } as JWT;
}

async function updateToken(current: JWT, session: unknown): Promise<JWT> {
  return jwtCallback({ token: current, trigger: "update", session } as never) as Promise<JWT>;
}

beforeEach(() => {
  vi.clearAllMocks();
});

describe("JWT tenant switch", () => {
  it("derives role and employeeId from the membership and ignores forged claims", async () => {
    const findMembership = vi.fn().mockResolvedValue({ role: "EMPLOYEE", employeeId: "employee-db" });
    mockedDb.mockReturnValue({ tenantMembership: { findFirst: findMembership } } as never);

    const result = await updateToken(token({ role: "ADMIN" }), {
      user: {
        activeTenantId: "tenant-b",
        tenantRole: "OWNER",
        employeeId: "another-employee",
      },
    });

    expect(result).toMatchObject({
      activeTenantId: "tenant-b",
      tenantRole: "EMPLOYEE",
      employeeId: "employee-db",
      role: "EMPLOYEE",
    });
    expect(findMembership).toHaveBeenCalledWith({
      where: {
        tenantId: "tenant-b",
        userId: "user-1",
        active: true,
        tenant: { status: "ACTIVE" },
      },
      select: { role: true, employeeId: true },
    });
  });

  it("keeps the previous tenant when the requested membership is not active", async () => {
    mockedDb.mockReturnValue({
      tenantMembership: { findFirst: vi.fn().mockResolvedValue(null) },
    } as never);
    const current = token({ role: "ADMIN", tenantRole: "ADMIN", employeeId: null });

    const result = await updateToken(current, {
      activeTenantId: "tenant-b",
      tenantRole: "OWNER",
      employeeId: "another-employee",
    });

    expect(result).toEqual(current);
    expect(result.activeTenantId).toBe("tenant-a");
    expect(result.employeeId).toBeNull();
  });

  it("clears the mandatory password change only after server-side confirmation", async () => {
    const findUnique = vi.fn()
      .mockResolvedValueOnce({ mustChangePassword: true })
      .mockResolvedValueOnce({ mustChangePassword: false });
    mockedDb.mockReturnValue({ user: { findUnique } } as never);

    const pending = await updateToken(token({ mustChangePassword: true }), { mustChangePassword: false });
    expect(pending.mustChangePassword).toBe(true);

    const completed = await updateToken(token({ mustChangePassword: true }), { mustChangePassword: false });
    expect(completed.mustChangePassword).toBe(false);
    expect(findUnique).toHaveBeenCalledTimes(2);
  });

  it("lets root select an active tenant without accepting membership claims", async () => {
    const findTenant = vi.fn().mockResolvedValue({ id: "tenant-b" });
    mockedDb.mockReturnValue({ tenant: { findFirst: findTenant } } as never);

    const result = await updateToken(token({ platformRole: "ROOT" }), {
      user: { activeTenantId: "tenant-b", tenantRole: "VIEWER", employeeId: "forged" },
    });

    expect(result).toMatchObject({
      activeTenantId: "tenant-b",
      tenantRole: "OWNER",
      employeeId: null,
      role: "ADMIN",
    });
    expect(findTenant).toHaveBeenCalledWith({
      where: { id: "tenant-b", status: "ACTIVE" },
      select: { id: true },
    });
  });
});
