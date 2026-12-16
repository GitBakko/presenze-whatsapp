import { NextRequest, NextResponse } from "next/server";
import { hash } from "bcryptjs";
import { z } from "zod";
import { getUnscopedPrisma } from "@/lib/db";
import { generateTemporaryPassword } from "@/lib/password-policy";
import { getClientIp, rateLimit } from "@/lib/rate-limit";
import { sendMail } from "@/lib/mail-send";

const recoverySchema = z.object({ email: z.string().trim().email().max(200) });
const responseBody = {
  message: "Se l'indirizzo è registrato, riceverai una password temporanea da cambiare al primo accesso.",
};

export async function POST(request: NextRequest) {
  const ip = getClientIp(request);
  const limit = rateLimit({ key: `password-recovery:${ip}`, max: 5, windowMs: 15 * 60_000 });
  if (!limit.ok) {
    const retryAfter = Math.max(1, Math.ceil((limit.resetAt - Date.now()) / 1000));
    return NextResponse.json(
      { error: "Troppi tentativi. Riprova più tardi." },
      { status: 429, headers: { "Retry-After": String(retryAfter) } },
    );
  }

  const parsed = recoverySchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: "Inserisci un indirizzo email valido" }, { status: 400 });
  }

  const email = parsed.data.email.toLowerCase();
  const temporaryPassword = generateTemporaryPassword();
  const passwordHash = await hash(temporaryPassword, 12);
  const prisma = getUnscopedPrisma();
  const user = await prisma.user.findFirst({ where: { email } });

  if (user?.active) {
    await prisma.user.update({
      where: { id: user.id },
      data: { passwordHash, mustChangePassword: true },
    });
    const portalUrl = process.env.NEXTAUTH_URL || "https://hr.epartner.it";
    const sent = await sendMail({
      to: user.email,
      subject: "Recupero password HR",
      text:
        `Ciao ${user.name},\n\n` +
        `la tua password temporanea è: ${temporaryPassword}\n\n` +
        `Accedi da: ${portalUrl}/login\n` +
        `Dopo l'accesso dovrai scegliere una nuova password. La password temporanea non potrà più essere utilizzata.\n\n` +
        `Se non hai richiesto questa operazione, contatta l'amministratore HR.`,
    });
    if (!sent) {
      await prisma.user.update({
        where: { id: user.id },
        data: { passwordHash: user.passwordHash, mustChangePassword: user.mustChangePassword },
      });
    }
  }

  return NextResponse.json(responseBody, { status: 202 });
}
