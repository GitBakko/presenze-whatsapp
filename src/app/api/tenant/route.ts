import { randomUUID } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { z } from "zod";
import { checkAuthAny, isAuthUser } from "@/lib/auth-guard";
import { getUnscopedPrisma } from "@/lib/db";
import { isValidAccentColor } from "@/lib/tenant-brand-theme";
import { toTenantBranding } from "@/lib/tenant-branding-core";
import { removeTenantAssets, saveTenantAsset, type TenantAssetKind } from "@/lib/tenant-assets";

const brandSelect = {
  id: true,
  slug: true,
  name: true,
  logoUrl: true,
  logoDarkUrl: true,
  faviconUrl: true,
  backgroundUrl: true,
  accentColor: true,
  timezone: true,
} as const;

const createSchema = z.object({
  slug: z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, "Slug non valido").max(63),
  name: z.string().trim().min(1).max(120),
  timezone: z.string().trim().min(1).max(64).default("Europe/Rome"),
  accentColor: z.string().trim().nullable().optional().refine(
    (value) => !value || isValidAccentColor(value),
    "Colore non valido",
  ),
});

function validTimeZone(value: string): boolean {
  try {
    new Intl.DateTimeFormat("it-IT", { timeZone: value }).format();
    return true;
  } catch {
    return false;
  }
}

function formFile(form: FormData, name: string): File | null {
  const value = form.get(name);
  return value instanceof File ? value : null;
}

export async function GET() {
  const user = await checkAuthAny();
  if (!isAuthUser(user)) return user;

  const prisma = getUnscopedPrisma();
  if (user.platformRole === "ROOT") {
    const tenants = await prisma.tenant.findMany({
      orderBy: { name: "asc" },
      select: brandSelect,
    });
    return NextResponse.json(tenants.map((tenant) => ({ ...toTenantBranding(tenant), role: "ROOT" })));
  }

  const memberships = await prisma.tenantMembership.findMany({
    where: { userId: user.id, active: true },
    include: { tenant: { select: brandSelect } },
    orderBy: { tenant: { name: "asc" } },
  });
  return NextResponse.json(
    memberships.map((membership) => ({
      ...toTenantBranding(membership.tenant),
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

  let raw: { slug?: unknown; name?: unknown; timezone?: unknown; accentColor?: unknown };
  let files: Record<TenantAssetKind, File | null> = { logo: null, logoDark: null, favicon: null, loginBackground: null };
  if (request.headers.get("content-type")?.includes("multipart/form-data")) {
    const form = await request.formData();
    raw = {
      slug: form.get("slug"),
      name: form.get("name"),
      timezone: form.get("timezone") || "Europe/Rome",
      accentColor: form.get("accentColor") || null,
    };
    files = {
      logo: formFile(form, "logo"),
      logoDark: formFile(form, "logoDark"),
      favicon: formFile(form, "favicon"),
      loginBackground: formFile(form, "loginBackground"),
    };
  } else {
    const body = await request.json().catch(() => null) as Record<string, unknown> | null;
    raw = {
      slug: body?.slug,
      name: body?.name,
      timezone: body?.timezone ?? "Europe/Rome",
      accentColor: body?.accentColor ?? null,
    };
  }

  const slug = typeof raw.slug === "string" ? raw.slug.trim().toLowerCase() : "";
  const parsed = createSchema.safeParse({ ...raw, slug });
  if (!parsed.success || !validTimeZone(parsed.data?.timezone ?? "")) {
    return NextResponse.json({ error: "Nome, slug, fuso orario o colore non validi" }, { status: 400 });
  }

  const tenantId = randomUUID();
  try {
    const logoUrl = await saveTenantAsset(tenantId, "logo", files.logo);
    const logoDarkUrl = await saveTenantAsset(tenantId, "logoDark", files.logoDark);
    const faviconUrl = await saveTenantAsset(tenantId, "favicon", files.favicon);

    const prisma = getUnscopedPrisma();
    const tenant = await prisma.$transaction(async (tx) => {
      const created = await tx.tenant.create({
        data: {
          id: tenantId,
          ...parsed.data,
          accentColor: parsed.data.accentColor || null,
          logoUrl,
          logoDarkUrl,
          faviconUrl,
        },
        select: brandSelect,
      });
      await tx.tenantMembership.create({
        data: { tenantId: created.id, userId: user.id, role: "OWNER" },
      });
      return created;
    });
    return NextResponse.json(toTenantBranding(tenant), { status: 201 });
  } catch (error) {
    await removeTenantAssets(tenantId);
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
      return NextResponse.json({ error: "Esiste già un tenant con questo slug" }, { status: 409 });
    }
    if (error instanceof Error && /^(File|Formato)/.test(error.message)) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }
    throw error;
  }
}
