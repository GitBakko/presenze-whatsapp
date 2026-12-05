import { NextRequest, NextResponse } from "next/server";
import { prisma, getRequestTenantId } from "@/lib/db";
import { checkAuth } from "@/lib/auth-guard";
import { sendMail } from "@/lib/mail-send";
import { notifyLeaveCancellation } from "@/lib/telegram-handlers";
import { getTelegramBot } from "@/lib/telegram-bot";
import { activeOnWhere } from "@/lib/employees/active";
import { todayRome } from "@/lib/tz";

/**
 * GET /api/settings/users
 * Lista utenti per la pagina di attivazione admin.
 *
 * POST /api/settings/users
 * Attiva un utente, opzionalmente associandolo a un dipendente.
 * Body: { userId, employeeId? }  — employeeId può essere null per utenti solo-admin
 *
 * DELETE /api/settings/users?id=<userId>
 * Disattiva un utente (active=false, employeeId=null).
 */

export async function GET() {
  const denied = await checkAuth();
  if (denied) return denied;
  const tenantId = await getRequestTenantId();

  const users = await prisma.user.findMany({
    where: { memberships: { some: { tenantId: tenantId } } },
    orderBy: [{ active: "asc" }, { createdAt: "desc" }],
    select: {
      id: true,
      email: true,
      name: true,
      role: true,
      active: true,
      employeeId: true,
      createdAt: true,
      lastLoginAt: true,
      receiveLeaveNotifications: true,
      receiveMonthlyReport: true,
      memberships: {
        where: { tenantId: tenantId },
        select: { role: true, active: true, employeeId: true },
      },
      employee: {
        select: { id: true, name: true, displayName: true },
      },
    },
  });

  // Per gli utenti in attesa, suggerisci un match employee per email
  const employees = await prisma.employee.findMany({
    where: activeOnWhere(todayRome()),
    select: { id: true, name: true, displayName: true, email: true },
    orderBy: { name: "asc" },
  });

  const pendingUsers = users.filter((u) => !u.active && u.memberships[0]?.role === "EMPLOYEE");
  const activeUsers = users.filter((u) => u.active && u.memberships[0]?.active);

  // Suggerisci match per email
  const suggestions: Record<string, string> = {};
  for (const pu of pendingUsers) {
    const match = employees.find(
      (e) => e.email && e.email.toLowerCase() === pu.email.toLowerCase()
    );
    if (match) suggestions[pu.id] = match.id;
  }

  return NextResponse.json({
    pending: pendingUsers.map((u) => ({
      id: u.id,
      email: u.email,
      name: u.name,
      createdAt: u.createdAt.toISOString(),
      suggestedEmployeeId: suggestions[u.id] ?? null,
    })),
    active: activeUsers.map((u) => ({
      id: u.id,
      email: u.email,
      name: u.name,
      role: ["OWNER", "ADMIN"].includes(u.memberships[0]?.role ?? "") ? "ADMIN" : "EMPLOYEE",
      employeeId: u.memberships[0]?.employeeId ?? u.employeeId,
      employeeName: u.employee
        ? u.employee.displayName || u.employee.name
        : null,
      createdAt: u.createdAt.toISOString(),
      lastLoginAt: u.lastLoginAt?.toISOString() ?? null,
      receiveLeaveNotifications: u.receiveLeaveNotifications,
      receiveMonthlyReport: u.receiveMonthlyReport,
    })),
    employees: employees.map((e) => ({
      id: e.id,
      name: e.displayName || e.name,
      email: e.email,
    })),
  });
}

export async function POST(request: NextRequest) {
  const denied = await checkAuth();
  if (denied) return denied;
  const tenantId = await getRequestTenantId();

  const body = await request.json();
  const { userId, employeeId } = body as {
    userId: string;
    employeeId: string | null;
  };

  if (!userId) {
    return NextResponse.json(
      { error: "userId obbligatorio" },
      { status: 400 }
    );
  }

  const user = await prisma.user.findFirst({
    where: { id: userId, memberships: { some: { tenantId: tenantId } } },
  });
  if (!user) {
    return NextResponse.json({ error: "Utente non trovato" }, { status: 404 });
  }

  // Only validate employee when an association is requested
  let employee = null;
  if (employeeId) {
    employee = await prisma.employee.findFirst({
      where: { id: employeeId },
    });
    if (!employee) {
      return NextResponse.json(
        { error: "Dipendente non trovato" },
        { status: 404 }
      );
    }

    // Verifica che l'employee non sia già associato a un altro user
    const existingLink = await prisma.user.findFirst({
      where: { employeeId },
    });
    if (existingLink && existingLink.id !== userId) {
      return NextResponse.json(
        { error: "Questo dipendente è già associato a un altro utente" },
        { status: 409 }
      );
    }
  }

  // Attiva e associa (employeeId può essere null per utenti solo-admin)
  await prisma.user.update({
    where: { id: userId },
    data: {
      active: true,
      employeeId: employeeId || null,
      memberships: {
        updateMany: {
          where: { tenantId: tenantId },
          data: { active: true, employeeId: employeeId || null },
        },
      },
    },
  });

  // ── Notifica al dipendente ─────────────────────────────────────────
  const portalUrl = process.env.NEXTAUTH_URL || "https://hr.epartner.it";

  // Email (solo se c'è un dipendente associato con email)
  if (employee && employee.email) {
    try {
      await sendMail({
        to: employee.email,
        subject: "Il tuo account ePartner HR è attivo",
        text:
          `Ciao ${employee.displayName || employee.name},\n\n` +
          `il tuo account sul portale ePartner HR è stato attivato.\n\n` +
          `Puoi accedere da: ${portalUrl}\n` +
          `Email: ${user.email}\n` +
          `Password: quella che hai scelto durante la registrazione\n\n` +
          `— ePartner HR`,
      });
    } catch (err) {
      console.error("[users/POST] sendMail activation failed:", err);
    }
  }

  // Telegram (solo se c'è un dipendente associato con chatId)
  if (employee && employee.telegramChatId) {
    const bot = getTelegramBot();
    if (bot) {
      try {
        await bot.sendMessage({
          chat_id: employee.telegramChatId,
          text:
            `✅ Il tuo account <b>ePartner HR</b> è stato attivato!\n\n` +
            `Puoi accedere al portale da:\n${portalUrl}\n\n` +
            `Email: <code>${user.email}</code>\n` +
            `Password: quella scelta durante la registrazione`,
          parse_mode: "HTML",
        });
      } catch (err) {
        console.error("[users/POST] telegram activation failed:", err);
      }
    }
  }

  void notifyLeaveCancellation; // unused import ref suppression

  return NextResponse.json({ ok: true });
}

export async function DELETE(request: NextRequest) {
  const denied = await checkAuth();
  if (denied) return denied;
  const tenantId = await getRequestTenantId();

  const { searchParams } = new URL(request.url);
  const id = searchParams.get("id");
  if (!id) {
    return NextResponse.json({ error: "id obbligatorio" }, { status: 400 });
  }

  const user = await prisma.user.findFirst({
    where: { id, memberships: { some: { tenantId: tenantId } } },
  });
  if (!user) return NextResponse.json({ error: "Utente non trovato" }, { status: 404 });

  await prisma.user.update({
    where: { id },
    data: {
      active: false,
      employeeId: null,
      memberships: {
        updateMany: {
          where: { tenantId: tenantId },
          data: { active: false, employeeId: null },
        },
      },
    },
  });

  return NextResponse.json({ ok: true });
}

/** PATCH — aggiorna il ruolo, le preferenze di notifica, il nome o l'associazione dipendente di un utente attivo. */
export async function PATCH(request: NextRequest) {
  const denied = await checkAuth();
  if (denied) return denied;
  const tenantId = await getRequestTenantId();

  const body = await request.json();
  const { userId, role, receiveLeaveNotifications } = body as {
    userId: string;
    role?: string;
    receiveLeaveNotifications?: boolean;
  };

  if (!userId) {
    return NextResponse.json({ error: "userId obbligatorio" }, { status: 400 });
  }

  const data: Record<string, unknown> = {};

  if (role !== undefined) {
    if (!["ADMIN", "EMPLOYEE"].includes(role)) {
      return NextResponse.json(
        { error: "role deve essere ADMIN o EMPLOYEE" },
        { status: 400 }
      );
    }
    data.role = role;
    data.memberships = {
      updateMany: {
        where: { tenantId: tenantId },
        data: { role },
      },
    };
  }

  if (typeof receiveLeaveNotifications === "boolean") {
    data.receiveLeaveNotifications = receiveLeaveNotifications;
  }

  if (typeof body.receiveMonthlyReport === "boolean") {
    data.receiveMonthlyReport = body.receiveMonthlyReport;
  }

  if (typeof body.name === "string" && body.name.trim()) {
    data.name = body.name.trim();
  }

  if ("employeeId" in body) {
    const newEmpId = body.employeeId as string | null;
    if (newEmpId) {
      // Verify employee exists and is not already linked to another user
      const emp = await prisma.employee.findFirst({ where: { id: newEmpId } });
      if (!emp) return NextResponse.json({ error: "Dipendente non trovato" }, { status: 404 });
      const existing = await prisma.user.findFirst({ where: { employeeId: newEmpId, id: { not: userId } } });
      if (existing) return NextResponse.json({ error: `Dipendente già associato a ${existing.name}` }, { status: 409 });
    }
    data.employeeId = newEmpId ?? null;
    data.memberships = {
      updateMany: {
        where: { tenantId: tenantId },
        data: { employeeId: newEmpId ?? null },
      },
    };
  }

  if (Object.keys(data).length === 0) {
    return NextResponse.json({ error: "Nessun campo da aggiornare" }, { status: 400 });
  }

  const user = await prisma.user.findFirst({
    where: { id: userId, memberships: { some: { tenantId: tenantId } } },
  });
  if (!user || !user.active) {
    return NextResponse.json({ error: "Utente non trovato o non attivo" }, { status: 404 });
  }

  await prisma.user.update({
    where: { id: userId },
    data,
  });

  return NextResponse.json({ ok: true });
}
