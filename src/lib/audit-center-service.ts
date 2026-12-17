import type { Prisma } from "@prisma/client";
import { prisma } from "./db";
import { isValidDateString } from "./work-time-adjustments";

export type AuditEntityType = "ATTENDANCE" | "LEAVE" | "WORK_TIME" | "PAYROLL";

export interface AuditCenterFilters {
  from?: string;
  to?: string;
  operatorId?: string;
  employeeId?: string;
  action?: string;
  entityType?: AuditEntityType;
  limit: number;
  offset: number;
}

export interface AuditCenterItem {
  id: string;
  occurredAt: string;
  entityType: AuditEntityType;
  action: string;
  operatorId: string | null;
  operatorName: string;
  employeeId: string | null;
  employeeName: string | null;
  summary: string;
  reason: string | null;
  changedFields: string[];
}

function romeOffsetMs(date: Date) {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: "Europe/Rome", year: "numeric", month: "2-digit", day: "2-digit",
    hour: "2-digit", minute: "2-digit", second: "2-digit", hourCycle: "h23",
  }).formatToParts(date);
  const values = Object.fromEntries(parts.filter((part) => part.type !== "literal").map((part) => [part.type, Number(part.value)]));
  return Date.UTC(values.year, values.month - 1, values.day, values.hour, values.minute, values.second) - date.getTime();
}

function romeDayStart(dayStartUtc: number) {
  let result = new Date(dayStartUtc);
  for (let i = 0; i < 2; i++) result = new Date(dayStartUtc - romeOffsetMs(result));
  return result;
}

function dateRange(from?: string, to?: string) {
  if ((from && !isValidDateString(from)) || (to && !isValidDateString(to)) || (from && to && from > to)) {
    throw Object.assign(new Error("Periodo non valido"), { kind: "validation" });
  }
  const range: { gte?: Date; lt?: Date } = {};
  if (from) {
    const [year, month, day] = from.split("-").map(Number);
    range.gte = romeDayStart(Date.UTC(year, month - 1, day));
  }
  if (to) {
    const [year, month, day] = to.split("-").map(Number);
    range.lt = romeDayStart(Date.UTC(year, month - 1, day + 1));
  }
  return range;
}

function changedFields(value: string) {
  try {
    const parsed = JSON.parse(value);
    return Array.isArray(parsed) ? parsed.filter((item): item is string => typeof item === "string") : [];
  } catch {
    return [];
  }
}

export async function getAuditCenter(filters: AuditCenterFilters) {
  const range = dateRange(filters.from, filters.to);
  const take = Math.min(filters.offset + filters.limit + 1, 10100);
  const entity = filters.entityType;
  const action = filters.action;
  const includeAttendance = !entity || entity === "ATTENDANCE";
  const includeLeave = !entity || entity === "LEAVE";
  const includeWorkTime = !entity || entity === "WORK_TIME";
  const includePayroll = !entity || entity === "PAYROLL";
  const leaveAction = action === "APPROVE" ? "APPROVED" : action === "REJECT" ? "REJECTED" : undefined;
  const skipForAction = (allowed: string[]) => Boolean(action && !allowed.includes(action));

  const attendanceWhere: Prisma.AttendanceRecordEditWhereInput = {
    editedAt: range,
    ...(filters.operatorId ? { editedById: filters.operatorId } : {}),
    ...(filters.employeeId ? { employeeId: filters.employeeId } : {}),
    ...(action ? { action } : {}),
  };
  const leaveWhere: Prisma.LeaveRequestEditWhereInput = {
    editedAt: range,
    ...(filters.operatorId ? { editedById: filters.operatorId } : {}),
    ...(filters.employeeId ? { leave: { employeeId: filters.employeeId } } : {}),
    ...(leaveAction ? { newStatus: leaveAction } : {}),
  };
  const workTimeWhere: Prisma.WorkTimeAdjustmentAuditWhereInput = {
    editedAt: range,
    ...(filters.operatorId ? { editedById: filters.operatorId } : {}),
    ...(filters.employeeId ? { employeeId: filters.employeeId } : {}),
    ...(action ? { action } : {}),
  };
  const payrollWhere: Prisma.PayrollImportWhereInput = {
    createdAt: range,
    ...(filters.operatorId ? { userId: filters.operatorId } : {}),
  };

  const membershipsPromise = prisma.tenantMembership.findMany({
    where: { active: true },
    select: { user: { select: { id: true, name: true } } },
  });
  const [memberships, attendance, leave, workTime, payroll] = await Promise.all([
    membershipsPromise,
    includeAttendance && !skipForAction(["CREATE", "UPDATE", "DELETE"])
      ? prisma.attendanceRecordEdit.findMany({
          where: attendanceWhere,
          include: { editedBy: { select: { id: true, name: true } } },
          orderBy: { editedAt: "desc" }, take,
        }) : Promise.resolve([]),
    includeLeave && !skipForAction(["UPDATE", "APPROVE", "REJECT"])
      ? prisma.leaveRequestEdit.findMany({
          where: leaveWhere,
          include: {
            editedBy: { select: { id: true, name: true } },
            leave: { select: { employeeId: true, type: true, startDate: true, endDate: true, employee: { select: { name: true, displayName: true } } } },
          },
          orderBy: { editedAt: "desc" }, take,
        }) : Promise.resolve([]),
    includeWorkTime && !skipForAction(["CREATE", "UPDATE", "DELETE"])
      ? prisma.workTimeAdjustmentAudit.findMany({
          where: workTimeWhere,
          include: { employee: { select: { name: true, displayName: true } } },
          orderBy: { editedAt: "desc" }, take,
        }) : Promise.resolve([]),
    includePayroll && !filters.employeeId && !skipForAction(["IMPORT"])
      ? prisma.payrollImport.findMany({
          where: payrollWhere,
          include: { user: { select: { id: true, name: true } } },
          orderBy: { createdAt: "desc" }, take,
        }) : Promise.resolve([]),
  ]);

  const operators = memberships.map(({ user }) => user).sort((a, b) => a.name.localeCompare(b.name));
  const operatorNames = new Map(operators.map((user) => [user.id, user.name]));
  const employeeIds = new Set<string>();
  for (const row of attendance) employeeIds.add(row.employeeId);
  for (const row of workTime) employeeIds.add(row.employeeId);
  const employees = employeeIds.size > 0
    ? await prisma.employee.findMany({ where: { id: { in: [...employeeIds] } }, select: { id: true, name: true, displayName: true } })
    : [];
  const employeeNames = new Map(employees.map((employee) => [employee.id, employee.displayName ?? employee.name]));

  const items: AuditCenterItem[] = [];
  for (const row of attendance) {
    items.push({
      id: `attendance-${row.id}`, occurredAt: row.editedAt.toISOString(), entityType: "ATTENDANCE", action: row.action,
      operatorId: row.editedById, operatorName: row.editedBy.name,
      employeeId: row.employeeId, employeeName: employeeNames.get(row.employeeId) ?? "Dipendente non più presente",
      summary: `${row.action} timbratura · ${row.newDate ?? row.oldDate ?? row.date} ${row.newType ?? row.oldType ?? ""} ${row.newDeclaredTime ?? row.oldDeclaredTime ?? ""}`.trim(),
      reason: row.reason, changedFields: changedFields(row.changedFields),
    });
  }
  for (const row of leave) {
    const derivedAction = row.newStatus !== row.oldStatus && row.newStatus === "APPROVED"
      ? "APPROVE" : row.newStatus !== row.oldStatus && row.newStatus === "REJECTED" ? "REJECT" : "UPDATE";
    if (action && derivedAction !== action) continue;
    items.push({
      id: `leave-${row.id}`, occurredAt: row.editedAt.toISOString(), entityType: "LEAVE", action: derivedAction,
      operatorId: row.editedById, operatorName: row.editedBy.name,
      employeeId: row.leave.employeeId, employeeName: row.leave.employee.displayName ?? row.leave.employee.name,
      summary: `${derivedAction} ${row.leave.type} · ${row.leave.startDate} → ${row.leave.endDate}`,
      reason: row.reason, changedFields: changedFields(row.changedFields),
    });
  }
  for (const row of workTime) {
    items.push({
      id: `work-time-${row.id}`, occurredAt: row.editedAt.toISOString(), entityType: "WORK_TIME", action: row.action,
      operatorId: row.editedById, operatorName: operatorNames.get(row.editedById ?? "") ?? "Utente non più presente",
      employeeId: row.employeeId, employeeName: row.employee.displayName ?? row.employee.name,
      summary: `${row.action} orario effettivo`, reason: row.reason,
      changedFields: [...new Set([...changedFields(row.oldValue ?? "[]"), ...changedFields(row.newValue ?? "[]")])],
    });
  }
  for (const row of payroll) {
    items.push({
      id: `payroll-${row.id}`, occurredAt: row.createdAt.toISOString(), entityType: "PAYROLL", action: "IMPORT",
      operatorId: row.userId, operatorName: row.user.name, employeeId: null, employeeName: null,
      summary: `Import payroll ${row.sourceMonth} · ${row.fileName}${row.profileName ? ` · ${row.profileName}` : ""}`,
      reason: null, changedFields: [],
    });
  }

  items.sort((a, b) => b.occurredAt.localeCompare(a.occurredAt));
  const page = items.slice(filters.offset, filters.offset + filters.limit);
  return { items: page, hasMore: items.length > filters.offset + filters.limit, operators };
}
