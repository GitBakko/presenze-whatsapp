import type { Session } from "next-auth";
import { auth } from "./auth";
import { getUnscopedPrisma } from "./db";
import { DEFAULT_TENANT_ID, enterTenantContext } from "./tenant-context";

export type AuthUser = Session["user"];
type TenantRole = "OWNER" | "ADMIN" | "EMPLOYEE" | "VIEWER" | null;

export async function checkAuth(): Promise<Response | null> {
  const user = await checkAuthAny();
  if (user instanceof Response) return user;
  if (user.platformRole !== "ROOT" && user.tenantRole !== "OWNER" && user.tenantRole !== "ADMIN") {
    return Response.json({ error: "Accesso riservato agli amministratori" }, { status: 403 });
  }
  return null;
}

export async function checkAuthAny(): Promise<AuthUser | Response> {
  const session = await auth();
  if (!session?.user) {
    return Response.json({ error: "Non autorizzato" }, { status: 401 });
  }
  const user = session.user;
  if (!user.active) {
    return Response.json({ error: "Account non attivato" }, { status: 403 });
  }

  const tenantId = user.activeTenantId ?? DEFAULT_TENANT_ID;
  enterTenantContext(tenantId);

  if (user.platformRole === "ROOT") return user;

  const membership = await getUnscopedPrisma().tenantMembership.findFirst({
    where: { tenantId, userId: user.id, active: true },
  });
  if (!membership) {
    return Response.json({ error: "Accesso non consentito per questo tenant" }, { status: 403 });
  }
  user.tenantRole = membership.role as TenantRole;
  return user;
}

export function isAuthUser(result: AuthUser | Response): result is AuthUser {
  return !(result instanceof Response);
}

export async function resolveEmployeeId(user: AuthUser): Promise<string | null> {
  if (user.platformRole === "ROOT" || user.tenantRole === "OWNER" || user.tenantRole === "ADMIN") return null;
  if (user.employeeId) return user.employeeId;

  const membership = await getUnscopedPrisma().tenantMembership.findFirst({
    where: { tenantId: user.activeTenantId ?? DEFAULT_TENANT_ID, userId: user.id, active: true },
  });
  return membership?.employeeId ?? null;
}
