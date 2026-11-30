import { getUnscopedPrisma } from "./db";

export type TenantRole = "OWNER" | "ADMIN" | "EMPLOYEE" | "VIEWER" | null;
export type PlatformRole = "USER" | "ROOT";
export type EffectiveRole = "ADMIN" | "EMPLOYEE";

export interface TenantAccess {
  tenantId: string;
  tenantRole: TenantRole;
  employeeId: string | null;
  role: EffectiveRole;
}

export function normalizeEffectiveRole(platformRole: PlatformRole, tenantRole: TenantRole): EffectiveRole {
  if (platformRole === "ROOT" || tenantRole === "OWNER" || tenantRole === "ADMIN") return "ADMIN";
  return "EMPLOYEE";
}

export async function resolveTenantAccess(
  userId: string,
  tenantId: string,
  platformRole: PlatformRole,
): Promise<TenantAccess | null> {
  const prisma = getUnscopedPrisma();

  if (platformRole === "ROOT") {
    const tenant = await prisma.tenant.findFirst({
      where: { id: tenantId, status: "ACTIVE" },
      select: { id: true },
    });
    return tenant
      ? { tenantId, tenantRole: "OWNER", employeeId: null, role: "ADMIN" }
      : null;
  }

  const membership = await prisma.tenantMembership.findFirst({
    where: { tenantId, userId, active: true, tenant: { status: "ACTIVE" } },
    select: { role: true, employeeId: true },
  });
  if (!membership || !["OWNER", "ADMIN", "EMPLOYEE", "VIEWER"].includes(membership.role)) return null;

  const tenantRole = membership.role as NonNullable<TenantRole>;
  return {
    tenantId,
    tenantRole,
    employeeId: membership.employeeId,
    role: normalizeEffectiveRole(platformRole, tenantRole),
  };
}
