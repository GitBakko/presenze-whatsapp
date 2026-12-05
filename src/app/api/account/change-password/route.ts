import { NextRequest, NextResponse } from "next/server";
import { hash } from "bcryptjs";
import { z } from "zod";
import { checkAuthAny, isAuthUser } from "@/lib/auth-guard";
import { prisma } from "@/lib/db";
import { passwordSchema } from "@/lib/password-policy";

const changeSchema = z.object({
  password: passwordSchema,
  confirmPassword: z.string(),
});

export async function POST(request: NextRequest) {
  const user = await checkAuthAny();
  if (!isAuthUser(user)) return user;

  const parsed = changeSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: "La password deve contenere da 8 a 128 caratteri" }, { status: 400 });
  }
  if (parsed.data.password !== parsed.data.confirmPassword) {
    return NextResponse.json({ error: "Le due password non coincidono" }, { status: 400 });
  }

  await prisma.user.update({
    where: { id: user.id },
    data: {
      passwordHash: await hash(parsed.data.password, 12),
      mustChangePassword: false,
    },
  });
  return NextResponse.json({ ok: true });
}
