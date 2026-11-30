import { NextRequest, NextResponse } from "next/server";
import { checkAuthAny, isAuthUser } from "@/lib/auth-guard";
import { getUnscopedPrisma } from "@/lib/db";

export async function GET() {
  const user = await checkAuthAny();
  if (!isAuthUser(user)) return user;

  const prisma = getUnscopedPrisma();
  if (user.platformRole === "ROOT") {
    const tenants = await prisma.tenant.findMany({
      orderBy: { name: "asc" },
      select: { id: true, slug: true, name: true },
    });
    return NextResponse.json(tenants.map((tenant) => ({ ...tenant, role: "ROOT" })));
  }

  const memberships = await prisma.tenantMembership.findMany({
    where: { userId: user.id, active: true },
    include: { tenant: { select: { id: true, slug: true, name: true } } },
    orderBy: { tenant: { name: "asc" } },
  });
  return NextResponse.json(
    memberships.map((membership) => ({
      id: membership.tenant.id,
      slug: membership.tenant.slug,
      name: membership.tenant.name,
      role: membership.role,
      employeeId: membership.employeeId,
    })),
  );
}

export async function POST(request: NextRequest) {
  const user = await checkAuthAny();
  if (!isAuthUser(user)) return user;
  if (user.platformRole !== "ROOT") {
    return NextResponse.json({ error: "Solo root può creare tenant" }, { status: 403 });
  }

  const body = await request.json().catch(() => null) as { slug?: unknown; name?: unknown } | null;
  const slug = typeof body?.slug === "string" ? body.slug.trim().toLowerCase() : "";
  const name = typeof body?.name === "string" ? body.name.trim() : "";
  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug) || !name) {
    return NextResponse.json({ error: "Slug o nome tenant non validi" }, { status: 400 });
  }

  const prisma = getUnscopedPrisma();
  const tenant = await prisma.$transaction(async (tx) => {
    const created = await tx.tenant.create({ data: { slug, name } });
    await tx.tenantMembership.create({
      data: { tenantId: created.id, userId: user.id, role: "OWNER" },
    });
    return created;
  });
  return NextResponse.json(tenant, { status: 201 });
}
