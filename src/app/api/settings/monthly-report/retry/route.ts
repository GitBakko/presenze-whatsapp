import { NextRequest, NextResponse } from "next/server";
import { checkAuth } from "@/lib/auth-guard";
import { prisma } from "@/lib/db";
import { retryMonthlyReportRecipient } from "@/lib/monthly-report-worker";

export async function POST(request: NextRequest) {
  const denied = await checkAuth();
  if (denied) return denied;

  const body = await request.json().catch(() => null) as { userId?: unknown } | null;
  if (typeof body?.userId !== "string" || !body.userId.trim()) {
    return NextResponse.json({ error: "Destinatario non valido" }, { status: 400 });
  }
  const userId = body.userId.trim();
  const membership = await prisma.tenantMembership.findFirst({
    where: {
      userId,
      role: { in: ["OWNER", "ADMIN"] },
      active: true,
      user: { active: true, receiveMonthlyReport: true },
    },
    select: { userId: true },
  });
  if (!membership) {
    return NextResponse.json({ error: "Destinatario non trovato nel tenant attivo" }, { status: 404 });
  }

  const sentTo = await retryMonthlyReportRecipient(userId);
  return NextResponse.json({ ok: sentTo === 1, sentTo });
}
