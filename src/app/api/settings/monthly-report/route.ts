import { NextRequest, NextResponse } from "next/server";
import { checkAuth } from "@/lib/auth-guard";
import { prisma, getRequestTenantId } from "@/lib/db";

export async function GET() {
  const denied = await checkAuth();
  if (denied) return denied;

  const [dayRow, enabledRow, memberships, deliveryRows] = await Promise.all([
    prisma.appSetting.findFirst({ where: { key: "monthlyReportDay" } }),
    prisma.appSetting.findFirst({ where: { key: "monthlyReportEnabled" } }),
    prisma.tenantMembership.findMany({
      where: {
        role: { in: ["OWNER", "ADMIN"] },
        active: true,
        user: { active: true, receiveMonthlyReport: true },
      },
      select: { user: { select: { id: true, email: true, name: true } } },
      orderBy: { user: { name: "asc" } },
    }),
    prisma.appSetting.findMany({ where: { key: { startsWith: "monthlyReport" } } }),
  ]);
  const values = new Map(deliveryRows.map((row) => [row.key, row.value]));
  const now = new Date();
  const scheduleKey = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;

  return NextResponse.json({
    day: dayRow ? parseInt(dayRow.value, 10) : 5,
    enabled: enabledRow ? enabledRow.value !== "false" : true,
    recipients: memberships.map(({ user }) => {
      let status: { lastAttemptAt?: string; lastSuccessAt?: string; lastError?: string } = {};
      try {
        status = JSON.parse(values.get(`monthlyReportStatus-${user.id}`) ?? "{}");
      } catch {
        status = {};
      }
      return {
        id: user.id,
        email: user.email,
        name: user.name,
        deliveredThisMonth: values.get(`monthlyReportSent-${scheduleKey}-${user.id}`) === "true",
        lastAttemptAt: status.lastAttemptAt ?? null,
        lastSuccessAt: status.lastSuccessAt ?? null,
        lastError: status.lastError ?? null,
      };
    }),
  });
}

export async function PUT(request: NextRequest) {
  const denied = await checkAuth();
  if (denied) return denied;
  const tenantId = await getRequestTenantId();

  const body = await request.json();
  const { day, enabled } = body as { day?: number; enabled?: boolean };

  if (day !== undefined) {
    if (!Number.isInteger(day) || day < 1 || day > 28) {
      return NextResponse.json({ error: "Giorno non valido (1-28)" }, { status: 400 });
    }
    await prisma.appSetting.upsert({
      where: { tenantId_key: { tenantId, key: "monthlyReportDay" } },
      create: { key: "monthlyReportDay", value: String(day) },
      update: { value: String(day) },
    });
  }

  if (typeof enabled === "boolean") {
    await prisma.appSetting.upsert({
      where: { tenantId_key: { tenantId, key: "monthlyReportEnabled" } },
      create: { key: "monthlyReportEnabled", value: String(enabled) },
      update: { value: String(enabled) },
    });
  }

  return NextResponse.json({ ok: true });
}
