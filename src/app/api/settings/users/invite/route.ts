import { NextRequest, NextResponse } from "next/server";
import { hash } from "bcryptjs";
import { z } from "zod";
import { checkAuth } from "@/lib/auth-guard";
import { getRequestTenantId, prisma } from "@/lib/db";
import { generateTemporaryPassword } from "@/lib/password-policy";
import { sendMail } from "@/lib/mail-send";

const inputSchema = z.object({
  emails: z.string().min(1).max(5000),
  role: z.enum(["ADMIN", "EMPLOYEE"]),
});
const emailSchema = z.string().email().max(200);

export async function POST(request: NextRequest) {
  const denied = await checkAuth();
  if (denied) return denied;

  const parsed = inputSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: "Inserisci le email e un ruolo valido" }, { status: 400 });
  }
  const emails = Array.from(new Set(parsed.data.emails.split(/[\s,;]+/).map((email) => email.trim().toLowerCase()).filter(Boolean)));
  if (emails.length === 0 || emails.length > 20 || emails.some((email) => !emailSchema.safeParse(email).success)) {
    return NextResponse.json({ error: "Inserisci da 1 a 20 indirizzi email validi" }, { status: 400 });
  }

  const tenantId = await getRequestTenantId();
  const tenant = await prisma.tenant.findFirst({ where: { id: tenantId }, select: { slug: true, name: true } });
  const loginUrl = `${process.env.NEXTAUTH_URL || "https://hr.epartner.it"}/login?tenant=${encodeURIComponent(tenant?.slug ?? tenantId)}`;
  const results: { email: string; status: "created" | "linked" | "exists" | "error"; emailSent: boolean | null }[] = [];

  for (const email of emails) {
    try {
      const existing = await prisma.user.findFirst({ where: { email } });
      if (existing) {
        const membership = await prisma.tenantMembership.findFirst({ where: { tenantId, userId: existing.id } });
        if (membership) {
          results.push({ email, status: "exists", emailSent: null });
          continue;
        }
        await prisma.tenantMembership.create({
          data: { tenantId, userId: existing.id, role: parsed.data.role, active: true },
        });
        if (!existing.active) await prisma.user.update({ where: { id: existing.id }, data: { active: true } });
        results.push({ email, status: "linked", emailSent: null });
        continue;
      }

      const temporaryPassword = generateTemporaryPassword();
      const user = await prisma.user.create({
        data: {
          email,
          name: email.split("@")[0].replace(/[._-]+/g, " "),
          passwordHash: await hash(temporaryPassword, 12),
          role: parsed.data.role,
          active: true,
          mustChangePassword: true,
        },
      });
      await prisma.tenantMembership.create({
        data: { tenantId, userId: user.id, role: parsed.data.role, active: true },
      });
      const emailSent = await sendMail({
        to: email,
        subject: `Invito a ${tenant?.name ?? tenantId} HR`,
        text:
          `Ciao,\n\nil tuo account per ${tenant?.name ?? tenantId} HR è pronto.\n\n` +
          `Accedi da: ${loginUrl}\nEmail: ${email}\nPassword temporanea: ${temporaryPassword}\n\n` +
          `Al primo accesso dovrai scegliere una nuova password.`,
      });
      results.push({ email, status: "created", emailSent });
    } catch {
      results.push({ email, status: "error", emailSent: null });
    }
  }

  return NextResponse.json({ results });
}
