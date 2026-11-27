import { NextRequest, NextResponse } from "next/server";
import { checkAuthAny, isAuthUser } from "@/lib/auth-guard";
import { getUnscopedPrisma } from "@/lib/db";
import { unstable_update } from "@/lib/auth";

export async function POST(request: NextRequest) {
  const user = await checkAuthAny();
  if (!isAuthUser(user)) return user;

  const body = await request.json().catch(() => null) as { tenantId?: unknown } | null;
  const tenantId = typeof body?.tenantId === "string" ? body.tenantId.trim() : "";
  if (!tenantId) {
    return NextResponse.json({ error: "tenantId obbligatorio" }, { status: 400 });
  }

  const prisma = getUnscopedPrisma();
  const tenant = await prisma.tenant.findFirst({ where: { id: tenantId, status: "ACTIVE" } });
  if (!tenant) {
    return NextResponse.json({ error: "Tenant non trovato o non attivo" }, { status: 404 });
  }

  if (user.platformRole !== "ROOT") {
    const membership = await prisma.tenantMembership.findFirst({
      where: { tenantId, userId: user.id, active: true },
    });
    if (!membership) {
      return NextResponse.json({ error: "Accesso non consentito per questo tenant" }, { status: 403 });
    }
    await unstable_update({
      user: {
        activeTenantId: tenantId,
        tenantRole: membership.role as "OWNER" | "ADMIN" | "EMPLOYEE" | "VIEWER",
        employeeId: membership.employeeId,
      },
    });
    return NextResponse.json({ ok: true });
  }

  await unstable_update({
    user: { activeTenantId: tenantId, tenantRole: "OWNER", employeeId: null },
  });
  return NextResponse.json({ ok: true });
}
