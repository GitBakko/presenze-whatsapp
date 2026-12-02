import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { checkAuthAny, isAuthUser } from "@/lib/auth-guard";
import { getUnscopedPrisma } from "@/lib/db";
import { isValidAccentColor } from "@/lib/tenant-brand-theme";
import { toTenantBranding } from "@/lib/tenant-branding-core";
import { saveTenantAsset } from "@/lib/tenant-assets";

const updateSchema = z.object({
  name: z.string().trim().min(1).max(120),
  timezone: z.string().trim().min(1).max(64),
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

export async function PUT(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const user = await checkAuthAny();
  if (!isAuthUser(user)) return user;
  if (user.platformRole !== "ROOT") {
    return NextResponse.json({ error: "Solo root può modificare tenant" }, { status: 403 });
  }

  const { id } = await params;
  const form = await request.formData();
  const parsed = updateSchema.safeParse({
    name: form.get("name"),
    timezone: form.get("timezone"),
    accentColor: form.get("accentColor") || null,
  });
  if (!parsed.success || !validTimeZone(parsed.data?.timezone ?? "")) {
    return NextResponse.json({ error: "Nome, fuso orario o colore non validi" }, { status: 400 });
  }

  const prisma = getUnscopedPrisma();
  const existing = await prisma.tenant.findFirst({ where: { id } });
  if (!existing) return NextResponse.json({ error: "Tenant non trovato" }, { status: 404 });

  try {
    const logoUrl = await saveTenantAsset(id, "logo", formFile(form, "logo"));
    const logoDarkUrl = await saveTenantAsset(id, "logoDark", formFile(form, "logoDark"));
    const faviconUrl = await saveTenantAsset(id, "favicon", formFile(form, "favicon"));
    const backgroundUrl = await saveTenantAsset(id, "loginBackground", formFile(form, "loginBackground"));
    const updated = await prisma.tenant.update({
      where: { id },
      data: {
        ...parsed.data,
        accentColor: parsed.data.accentColor || null,
        ...(logoUrl ? { logoUrl } : {}),
        ...(logoDarkUrl ? { logoDarkUrl } : {}),
        ...(faviconUrl ? { faviconUrl } : {}),
        ...(backgroundUrl ? { backgroundUrl } : {}),
        ...(form.get("removeBackground") === "1" ? { backgroundUrl: null } : {}),
      },
    });
    return NextResponse.json(toTenantBranding(updated));
  } catch (error) {
    if (error instanceof Error && /^(File|Formato)/.test(error.message)) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }
    throw error;
  }
}
