import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import {
  calculateDailyStats,
  effectiveScheduledMinutes,
  type DailyRecord,
  type DailyStats,
  type EmployeeScheduleDay,
} from "@/lib/calculator";
import { checkAuthAny, isAuthUser, resolveEmployeeId } from "@/lib/auth-guard";
import { computeLeaveBalanceFromData } from "@/lib/leaves/balance";
import { getPayrollCutoffEnd } from "@/lib/leaves/balance-service";
import { computeMonteTrend, type MonteTrendEmployeeInput } from "@/lib/leaves/monte-trend";
import { isActiveOn } from "@/lib/employees/active";
import { isNonWorkingDay, getNonWorkingDayLabel } from "@/lib/holidays-it";
import { getDayOfWeek, hmToMinutes } from "@/lib/date-utils";
import { todayRome } from "@/lib/tz";
import {
  computeRanges,
  computeKpis,
  computeAssenzeChart,
  MESI_ABBR,
} from "@/lib/dashboard-helpers";
import type {
  DashboardStatsResponse,
  EmployeeTodayStatus,
  EmployeeStatus,
  AnomalyRecent,
  LeaveBalanceRow,
  OreChartPoint,
  LeaveListItem,
} from "@/types/dashboard";

/**
 * GET /api/stats/dashboard
 *
 * Endpoint principale per la dashboard HR. Restituisce tutto il
 * necessario per popolare la dashboard in una singola request.
 *
 * Query params:
 *   period: 'today' | 'month' | 'quarter'  (default 'month')
 *   chart:  'ore_mensili' | 'assenze_tipologia' | 'all' | undefined
 *   months: number (default 8, solo per chart=ore_mensili)
 */

export async function GET(request: NextRequest) {
  const authResult = await checkAuthAny();
  if (!isAuthUser(authResult)) return authResult;
  const isAdmin = authResult.role === "ADMIN";

  // Il JWT potrebbe avere employeeId=null se è stato creato prima
  // dell'attivazione admin. resolveEmployeeId() fa fallback al DB.
  const selfEmployeeId = await resolveEmployeeId(authResult);


  const { searchParams } = new URL(request.url);
  const period = (searchParams.get("period") || "month") as "today" | "month" | "quarter";
  const chart = searchParams.get("chart") || "all";
  const chartMonths = parseInt(searchParams.get("months") || "8", 10);

  const now = new Date();
  const today = todayRome(now);
  const today14 = todayRome(new Date(now.getTime() + 14 * 86400000));
  const currentYear = now.getFullYear();
  const currentMonth = now.getMonth(); // 0-based

  // ── Calcola range corrente e precedente ────────────────────────────
  const { from, to, prevFrom, prevTo } = computeRanges(period, now);

  // ── Parallel data fetching ─────────────────────────────────────────
  const [
    allEmployees,
    schedules,
    todayRecords,
    currentRecords,
    prevRecords,
    todayLeaves,
    upcomingLeavesRaw,
    periodLeaves,
    prevPeriodLeaves,
    anomaliesUnresolved,
    _anomaliesTotal,
    anomaliesResolvedPeriod,
    anomaliesTotalPeriod,
    anomaliesResolvedPrev,
    anomaliesTotalPrev,
    recentAnomalies,
    dismissedAnomalies,
    attendanceAdjustments,
  ] = await Promise.all([
    prisma.employee.findMany({
      select: { id: true, name: true, displayName: true, avatarUrl: true, contractType: true, hireDate: true, terminationDate: true },
    }),
    prisma.employeeSchedule.findMany(),
    // Records di oggi (per sezione A + D)
    prisma.attendanceRecord.findMany({
      where: { date: today },
      include: { employee: true },
      orderBy: { declaredTime: "asc" },
    }),
    // Records del periodo corrente (per KPI sezione B)
    prisma.attendanceRecord.findMany({
      where: { date: { gte: from, lte: to } },
      include: { employee: true },
      orderBy: [{ date: "asc" }, { declaredTime: "asc" }],
    }),
    // Records del periodo precedente (per delta)
    prisma.attendanceRecord.findMany({
      where: { date: { gte: prevFrom, lte: prevTo } },
      include: { employee: true },
      orderBy: [{ date: "asc" }, { declaredTime: "asc" }],
    }),
    // Leaves approvati di oggi (per sezione D)
    prisma.leaveRequest.findMany({
      where: { status: "APPROVED", startDate: { lte: today }, endDate: { gte: today } },
      include: { employee: { select: { id: true, name: true, displayName: true } } },
    }),
    // Leaves dei prossimi 14 giorni (startDate > today, startDate <= today+14)
    prisma.leaveRequest.findMany({
      where: { status: "APPROVED", startDate: { gt: today, lte: today14 } },
      include: { employee: { select: { id: true, name: true, displayName: true } } },
      orderBy: [{ startDate: "asc" }],
    }),
    // Leaves del periodo corrente (per KPI malattia + assenteismo)
    prisma.leaveRequest.findMany({
      where: { status: "APPROVED", startDate: { lte: to }, endDate: { gte: from } },
    }),
    // Leaves del periodo precedente (per delta)
    prisma.leaveRequest.findMany({
      where: { status: "APPROVED", startDate: { lte: prevTo }, endDate: { gte: prevFrom } },
    }),
    // Anomalie non risolte globali (per sezione A)
    prisma.anomaly.count({ where: { resolved: false, date: { lt: today } } }),
    prisma.anomaly.count({ where: { date: { lt: today } } }),
    // Anomalie risolte/totali nel periodo (per KPI % risolta)
    prisma.anomaly.count({ where: { resolved: true, date: { gte: from, lte: to } } }),
    prisma.anomaly.count({ where: { date: { gte: from, lte: to } } }),
    prisma.anomaly.count({ where: { resolved: true, date: { gte: prevFrom, lte: prevTo } } }),
    prisma.anomaly.count({ where: { date: { gte: prevFrom, lte: prevTo } } }),
    // Ultime 4 anomalie non risolte per sezione D
    prisma.anomaly.findMany({
      where: { resolved: false, date: { lt: today } },
      include: { employee: true },
      orderBy: [{ date: "desc" }, { createdAt: "desc" }],
      take: 20, // prendiamo di più e ordiniamo per severity in JS
    }),
    prisma.anomaly.findMany({
      where: { resolved: true },
      select: { employeeId: true, date: true, type: true, description: true },
    }),
    prisma.workTimeAdjustment.findMany({
      where: { deletedAt: null, startDate: { lte: to }, endDate: { gte: prevFrom } },
    }),
  ]);

  // ── Schedule map ───────────────────────────────────────────────────
  const scheduleMap = new Map<string, Map<number, EmployeeScheduleDay>>();
  for (const s of schedules) {
    if (!scheduleMap.has(s.employeeId)) scheduleMap.set(s.employeeId, new Map());
    scheduleMap.get(s.employeeId)!.set(s.dayOfWeek, {
      block1Start: s.block1Start, block1End: s.block1End,
      block2Start: s.block2Start, block2End: s.block2End,
    });
  }

  // Flat per-employee schedule rows (with dayOfWeek) for computeLeaveBalanceFromData
  const scheduleRowsByEmp = new Map<string, typeof schedules>();
  for (const s of schedules) {
    const arr = scheduleRowsByEmp.get(s.employeeId) ?? [];
    arr.push(s);
    scheduleRowsByEmp.set(s.employeeId, arr);
  }

  const attendanceAdjustmentsByEmp = new Map<string, typeof attendanceAdjustments>();
  for (const adjustment of attendanceAdjustments) {
    const rows = attendanceAdjustmentsByEmp.get(adjustment.employeeId) ?? [];
    rows.push(adjustment);
    attendanceAdjustmentsByEmp.set(adjustment.employeeId, rows);
  }

  const dismissedSet = new Set(
    dismissedAnomalies.map((d) => `${d.employeeId}|${d.date}|${d.type}|${d.description}`)
  );

  // ── Helper: calcola stats da records ───────────────────────────────
  function calcStats(records: typeof todayRecords): DailyStats[] {
    const grouped = new Map<string, DailyRecord>();
    for (const r of records) {
      const key = `${r.employeeId}-${r.date}`;
      if (!grouped.has(key)) {
        grouped.set(key, {
          employeeId: r.employeeId,
          employeeName: r.employee.displayName || r.employee.name,
          date: r.date,
          records: [],
        });
      }
      grouped.get(key)!.records.push({
        type: r.type as DailyRecord["records"][0]["type"],
        declaredTime: r.declaredTime,
        messageTime: r.messageTime,
      });
    }
    return Array.from(grouped.values()).map((dr) => {
      const dow = getDayOfWeek(dr.date);
      const empSchedule = scheduleMap.get(dr.employeeId)?.get(dow) ?? null;
      const s = calculateDailyStats(dr, empSchedule, effectiveScheduledMinutes(empSchedule, dr.date, attendanceAdjustmentsByEmp.get(dr.employeeId) ?? []));
      s.anomalies = s.anomalies.filter(
        (a) => !dismissedSet.has(`${s.employeeId}|${s.date}|${a.type}|${a.description}`)
      );
      s.hasAnomaly = s.anomalies.length > 0;
      return s;
    });
  }

  const todayStatsArr = calcStats(todayRecords);
  const currentStats = calcStats(currentRecords);
  const prevStats = calcStats(prevRecords);

  // Dipendenti attivi OGGI (per conteggi live; lo storico usa isActiveOn per-periodo).
  const activeTodayEmployees = allEmployees.filter((e) => isActiveOn(e, today));
  const totalEmployees = activeTodayEmployees.length;

  // ── SEZIONE A — Riepilogo Oggi ─────────────────────────────────────
  const todayLeaveMap = new Map<string, string>();
  for (const l of todayLeaves) {
    todayLeaveMap.set(l.employeeId, l.type);
  }

  const presentTodayIds = new Set(
    todayStatsArr.filter((d) => d.entries.length > 0).map((d) => d.employeeId)
  );
  const ferieTodayCount = [...todayLeaveMap.values()].filter((t) =>
    ["VACATION", "VACATION_HALF_AM", "VACATION_HALF_PM"].includes(t)
  ).length;
  const malattiaTodayCount = [...todayLeaveMap.values()].filter((t) => t === "SICK").length;
  const assentiToday = totalEmployees - presentTodayIds.size - ferieTodayCount - malattiaTodayCount;

  // ── Leave detail lists for dashboard boxes ──────────────────────────
  const todayLeavesList: LeaveListItem[] = todayLeaves
    .sort((a, b) => a.employee.name.localeCompare(b.employee.name))
    .map((l) => ({
      employeeId: l.employeeId,
      employeeName: l.employee.displayName ?? l.employee.name,
      type: l.type,
      startDate: l.startDate,
      endDate: l.endDate,
      hours: l.hours,
      timeSlots: l.timeSlots,
    }));

  const upcomingLeavesList: LeaveListItem[] = upcomingLeavesRaw
    .sort((a, b) => a.startDate.localeCompare(b.startDate) || a.employee.name.localeCompare(b.employee.name))
    .map((l) => ({
      employeeId: l.employeeId,
      employeeName: l.employee.displayName ?? l.employee.name,
      type: l.type,
      startDate: l.startDate,
      endDate: l.endDate,
      hours: l.hours,
      timeSlots: l.timeSlots,
    }));

  // ── Giorno non lavorativo ────────────────────────────────────────────
  const isNonWorkingToday = isNonWorkingDay(today);
  const nonWorkingLabel = getNonWorkingDayLabel(today);

  const todaySection = isNonWorkingToday
    ? {
        totalEmployees,
        presenti: 0,
        assenti: 0,
        ferie: ferieTodayCount,
        malattia: malattiaTodayCount,
        anomalieAperte: anomaliesUnresolved,
      }
    : {
        totalEmployees,
        presenti: presentTodayIds.size,
        assenti: Math.max(0, assentiToday),
        ferie: ferieTodayCount,
        malattia: malattiaTodayCount,
        anomalieAperte: anomaliesUnresolved,
      };

  // ── SEZIONE B — KPI ────────────────────────────────────────────────
  const kpi = computeKpis(
    currentStats, prevStats,
    periodLeaves, prevPeriodLeaves,
    totalEmployees, from, to, prevFrom, prevTo,
    anomaliesResolvedPeriod, anomaliesTotalPeriod,
    anomaliesResolvedPrev, anomaliesTotalPrev
  );

  // ── Mappa ROL/permessi mattutini di oggi per compensazione ritardo ──
  const todayMorningCoverMap = new Map<string, number>();
  for (const l of todayLeaves) {
    // VACATION_HALF_AM copre tutta la mattina → il dipendente non è in ritardo
    if (l.type === "VACATION_HALF_AM") {
      todayMorningCoverMap.set(l.employeeId, 999);
      continue;
    }
    // ROL/permessi con timeSlots mattutini
    if (l.timeSlots) {
      try {
        const slots = (typeof l.timeSlots === "string" ? JSON.parse(l.timeSlots) : l.timeSlots) as { from: string; to: string }[];
        for (const slot of slots) {
          if (hmToMinutes(slot.from) < 720) { // inizia prima di mezzogiorno
            const mins = hmToMinutes(slot.to) - hmToMinutes(slot.from);
            if (mins > 0) {
              todayMorningCoverMap.set(
                l.employeeId,
                (todayMorningCoverMap.get(l.employeeId) ?? 0) + mins
              );
            }
          }
        }
      } catch { /* timeSlots malformato */ }
    }
  }

  // ── SEZIONE D — Dipendenti oggi ────────────────────────────────────
  const employeesToday: EmployeeTodayStatus[] = activeTodayEmployees.map((emp) => {
    // Se oggi è non lavorativo, tutti hanno status "nonWorking"
    if (isNonWorkingToday) {
      return {
        id: emp.id,
        name: emp.displayName || emp.name,
        avatarUrl: emp.avatarUrl,
        status: "nonWorking" as EmployeeStatus,
        entryTime: null,
        delayMinutes: 0,
        label: nonWorkingLabel,
      };
    }

    const dayStats = todayStatsArr.find((d) => d.employeeId === emp.id);
    const leaveType = todayLeaveMap.get(emp.id);

    let status: EmployeeStatus = "absent";
    let entryTime: string | null = null;
    let delayMinutes = 0;
    let label: string | null = null;

    if (leaveType === "SICK") {
      status = "sick";
      label = "Malattia";
    } else if (leaveType && ["VACATION", "VACATION_HALF_AM", "VACATION_HALF_PM"].includes(leaveType)) {
      status = "vacation";
      label = "Ferie";
    } else if (dayStats && dayStats.entries.length > 0) {
      entryTime = dayStats.entries[0];
      // Compensazione ritardo: sottrai i minuti coperti da ROL/permessi mattutini
      let rawDelay = dayStats.morningDelay;
      const morningCover = todayMorningCoverMap.get(emp.id) ?? 0;
      if (morningCover > 0 && rawDelay > 0) {
        rawDelay = Math.max(0, rawDelay - morningCover);
      }
      delayMinutes = rawDelay;
      status = delayMinutes > 15 ? "late" : "present";
    }

    return {
      id: emp.id,
      name: emp.displayName || emp.name,
      avatarUrl: emp.avatarUrl,
      status,
      entryTime,
      delayMinutes,
      label,
    };
  });

  // Ordina: presenti > in ritardo > assenti > malattia > ferie > nonWorking, poi per nome
  const statusOrder: Record<EmployeeStatus, number> = {
    present: 0, late: 1, absent: 2, sick: 3, vacation: 4, nonWorking: 5,
  };
  employeesToday.sort((a, b) => {
    const so = statusOrder[a.status] - statusOrder[b.status];
    if (so !== 0) return so;
    return a.name.localeCompare(b.name);
  });

  // ── SEZIONE D — Anomalie recenti ───────────────────────────────────
  const severityMap: Record<string, number> = {
    MISSING_EXIT: 2, MISSING_ENTRY: 2,
    PAUSE_NO_END: 1, OVERTIME_NO_END: 1, MISMATCHED_PAIRS: 1,
    TIME_OVERLAP: 0, TIME_BLOCK_MISMATCH: 0,
  };
  const anomalieRecenti: AnomalyRecent[] = recentAnomalies
    .map((a) => ({
      id: a.id,
      employeeName: a.employee.displayName || a.employee.name,
      type: a.type,
      description: a.description,
      date: a.date,
      severity: severityMap[a.type] ?? 0,
    }))
    .sort((a, b) => b.severity - a.severity || b.date.localeCompare(a.date))
    .slice(0, 4);

  // ── SEZIONE E — Saldi ferie/ROL ────────────────────────────────────
  const leaveBalances: LeaveBalanceRow[] = [];
  const isH2 = currentMonth >= 6;

  const empIds = allEmployees.map((e) => e.id);
  const yearStartIso = `${currentYear}-01-01`;
  const yearEndIso = `${currentYear}-12-31`;

  const [balanceRows, approvedLeavesAllYear, workTimeAdjustments] = await Promise.all([
    prisma.leaveBalance.findMany({
      where: { employeeId: { in: empIds }, year: currentYear },
    }),
    prisma.leaveRequest.findMany({
      where: {
        employeeId: { in: empIds },
        status: "APPROVED",
        startDate: { gte: yearStartIso, lte: yearEndIso },
      },
    }),
    prisma.workTimeAdjustment.findMany({
      where: { employeeId: { in: empIds }, deletedAt: null, startDate: { lte: yearEndIso }, endDate: { gte: yearStartIso } },
    }),
  ]);

  const balanceByEmp = new Map(balanceRows.map((b) => [b.employeeId, b]));
  const adjustmentsByEmp = new Map<string, typeof workTimeAdjustments>();
  for (const adjustment of workTimeAdjustments) {
    const rows = adjustmentsByEmp.get(adjustment.employeeId) ?? [];
    rows.push(adjustment);
    adjustmentsByEmp.set(adjustment.employeeId, rows);
  }
  const leavesByEmp = new Map<string, typeof approvedLeavesAllYear>();
  for (const l of approvedLeavesAllYear) {
    const arr = leavesByEmp.get(l.employeeId) ?? [];
    arr.push(l);
    leavesByEmp.set(l.employeeId, arr);
  }

  const payrollCutoffEnd = await getPayrollCutoffEnd(currentYear);
  for (const emp of allEmployees) {
    try {
      const bal = computeLeaveBalanceFromData(
        {
          id: emp.id,
          hireDate: emp.hireDate,
          terminationDate: emp.terminationDate,
          contractType: emp.contractType,
          schedule: scheduleRowsByEmp.get(emp.id) ?? [],
        },
        balanceByEmp.get(emp.id) ?? null,
        leavesByEmp.get(emp.id) ?? [],
        currentYear,
        new Date(),
        payrollCutoffEnd,
        adjustmentsByEmp.get(emp.id) ?? [],
      );
      const vacTotal = bal.vacationCarryOver + bal.vacationAccrued + bal.vacationAccrualAdjust;
      // Progress "to today": only goduto (past) consumption fills the bar, so
      // future-approved/predictor leaves don't inflate it.
      const vacPercent = vacTotal > 0 ? (bal.vacationUsedPast / vacTotal) * 100 : 0;
      leaveBalances.push({
        employeeId: emp.id,
        employeeName: emp.displayName || emp.name,
        avatarUrl: emp.avatarUrl,
        vacationUsed: bal.vacationUsed,
        vacationUsedPast: bal.vacationUsedPast,
        vacationFutureHuman: bal.vacationFutureHuman,
        vacationFuturePredictor: bal.vacationFuturePredictor,
        vacationTotal: Math.round(vacTotal * 100) / 100,
        vacationRemaining: bal.vacationRemaining,
        vacationPercent: Math.round(vacPercent * 10) / 10,
        // ROL residue "to today": don't subtract ROL not yet enjoyed (future).
        rolRemaining: bal.rolRemainingAsOfToday,
        alert: isH2 && bal.vacationRemaining < 5,
      });
    } catch {
      // skip employees without valid schedule
    }
  }
  leaveBalances.sort((a, b) => a.employeeName.localeCompare(b.employeeName));

  // Inputs for the monte ferie/permessi trend (reuses the data already fetched
  // for Sezione E). One series per employee + a company total, residual-as-of.
  const monteTrendInputs: MonteTrendEmployeeInput[] = allEmployees.map((emp) => ({
    id: emp.id,
    name: emp.displayName || emp.name,
    employee: {
      id: emp.id,
      hireDate: emp.hireDate,
      terminationDate: emp.terminationDate,
      contractType: emp.contractType,
      schedule: scheduleRowsByEmp.get(emp.id) ?? [],
    },
    balance: balanceByEmp.get(emp.id) ?? null,
    leaves: (leavesByEmp.get(emp.id) ?? []).map((l) => ({
      type: l.type, startDate: l.startDate, endDate: l.endDate, hours: l.hours, timeSlots: l.timeSlots, source: l.source,
    })),
  }));

  // ── SEZIONE C — Grafici (opzionale) ────────────────────────────────
  const charts: DashboardStatsResponse["charts"] = {};

  if (chart === "ore_mensili" || chart === "all") {
    charts.oreMensili = await computeOreChart(
      chartMonths, scheduleMap, allEmployees, dismissedSet
    );
  }

  if (chart === "assenze_tipologia" || chart === "all") {
    charts.assenzeTipologia = computeAssenzeChart(periodLeaves, from, to);
  }

  if (chart === "monte_ferie" || chart === "all") {
    charts.monteFeriePermessi = computeMonteTrend(monteTrendInputs, currentYear, now, payrollCutoffEnd);
  }

  // Grafici ritardo e straordinario per dipendente (solo admin, chart=all)
  if (chart === "all") {
    // Ritardo per dipendente: aggrega currentStats per employeeId
    // Applica la stessa compensazione ROL usata nei KPI
    const delayMap = new Map<string, { name: string; totalMin: number; days: number }>();
    const overtimeMap = new Map<string, { name: string; totalMin: number; days: number }>();

    // Mappa ROL mattutini del periodo per compensazione ritardo
    const periodMorningRol = new Map<string, number>();
    for (const l of periodLeaves) {
      if (l.type === "VACATION_HALF_AM") {
        const s = l.startDate < from ? from : l.startDate;
        const e = l.endDate > to ? to : l.endDate;
        const cur = new Date(s);
        const end = new Date(e);
        while (cur <= end) {
          // eslint-disable-next-line local/no-iso-split -- UTC day key matches LeaveRequest.startDate (UTC midnight) and DailyStats.date used downstream
          periodMorningRol.set(`${l.employeeId}|${cur.toISOString().split("T")[0]}`, 999);
          cur.setUTCDate(cur.getUTCDate() + 1);
        }
        continue;
      }
      if (!l.timeSlots) continue;
      try {
        const slots = (typeof l.timeSlots === "string" ? JSON.parse(l.timeSlots) : l.timeSlots) as { from: string; to: string }[];
        for (const slot of slots) {
          if (hmToMinutes(slot.from) < 720) {
            const mins = hmToMinutes(slot.to) - hmToMinutes(slot.from);
            if (mins > 0) {
              const s = l.startDate < from ? from : l.startDate;
              const e = l.endDate > to ? to : l.endDate;
              const cur = new Date(s);
              const end = new Date(e);
              while (cur <= end) {
                // eslint-disable-next-line local/no-iso-split -- UTC day key matches LeaveRequest.startDate (UTC midnight) and DailyStats.date used downstream
                const key = `${l.employeeId}|${cur.toISOString().split("T")[0]}`;
                periodMorningRol.set(key, (periodMorningRol.get(key) ?? 0) + mins);
                cur.setUTCDate(cur.getUTCDate() + 1);
              }
            }
          }
        }
      } catch { /* ignore */ }
    }

    for (const d of currentStats) {
      const empName = d.employeeName;

      // Ritardo compensato
      let morningDelay = d.morningDelay;
      const rolCover = periodMorningRol.get(`${d.employeeId}|${d.date}`) ?? 0;
      if (rolCover > 0 && morningDelay > 0) morningDelay = Math.max(0, morningDelay - rolCover);
      const totalDelay = morningDelay + d.afternoonDelay;
      if (totalDelay > 0) {
        const cur = delayMap.get(d.employeeId) ?? { name: empName, totalMin: 0, days: 0 };
        cur.totalMin += totalDelay;
        cur.days += 1;
        delayMap.set(d.employeeId, cur);
      }

      // Straordinario
      if (d.overtime > 0) {
        const cur = overtimeMap.get(d.employeeId) ?? { name: empName, totalMin: 0, days: 0 };
        cur.totalMin += Math.round(d.overtime * 60);
        cur.days += 1;
        overtimeMap.set(d.employeeId, cur);
      }
    }

    charts.ritardoPerDipendente = Array.from(delayMap.values())
      .map((v) => ({
        employeeName: v.name,
        totalMinutes: v.totalMin,
        avgMinutes: v.days > 0 ? Math.round(v.totalMin / v.days) : 0,
        days: v.days,
      }))
      .sort((a, b) => b.totalMinutes - a.totalMinutes);

    charts.straordinarioPerDipendente = Array.from(overtimeMap.values())
      .map((v) => ({
        employeeName: v.name,
        totalMinutes: v.totalMin,
        avgMinutes: v.days > 0 ? Math.round(v.totalMin / v.days) : 0,
        days: v.days,
      }))
      .sort((a, b) => b.totalMinutes - a.totalMinutes);
  }

  // ── Filtro employee: i dipendenti vedono solo i propri dati ─────────
  // Se l'utente e' EMPLOYEE, SEMPRE filtra — anche se selfEmployeeId
  // e' null (account non ancora associato a un dipendente).
  if (!isAdmin) {
    if (!selfEmployeeId) {
      // Employee senza associazione: dashboard vuota
      const emptyResponse: DashboardStatsResponse = {
        period, generatedAt: new Date().toISOString(),
        isNonWorkingToday, nonWorkingLabel,
        today: { totalEmployees: 0, presenti: 0, assenti: 0, ferie: 0, malattia: 0, anomalieAperte: 0 },
        kpi: {
          tassoPresenza: { value: 0, delta: 0 }, tassoPuntualita: { value: 0, delta: 0 },
          ritardoMedioMin: { value: 0, delta: 0 }, tassoAssenteismo: { value: 0, delta: 0 },
          oreStraordTotali: { value: 0, delta: 0 }, oreLavorateMediaDip: { value: 0, delta: 0 },
          giorniMalattia: { value: 0, delta: 0 }, percAnomalieRisolte: { value: 0, delta: 0 },
        },
        employeesToday: [], anomalieRecenti: [], leaveBalances: [],
        todayLeaves: [], upcomingLeaves: [],
      };
      return NextResponse.json(emptyResponse);
    }
    // KPI: ricalcola solo per il proprio ID
    const ownCurrent = currentStats.filter((d) => d.employeeId === selfEmployeeId);
    const ownPrev = prevStats.filter((d) => d.employeeId === selfEmployeeId);
    const ownLeaves = periodLeaves.filter((l) => l.employeeId === selfEmployeeId);
    const ownPrevLeaves = prevPeriodLeaves.filter((l) => l.employeeId === selfEmployeeId);
    const ownKpi = computeKpis(
      ownCurrent, ownPrev, ownLeaves, ownPrevLeaves,
      1, from, to, prevFrom, prevTo,
      anomaliesResolvedPeriod, anomaliesTotalPeriod,
      anomaliesResolvedPrev, anomaliesTotalPrev
    );

    const ownBalance = leaveBalances.filter((b) => b.employeeId === selfEmployeeId);
    const ownTodayStatus = employeesToday.find((e) => e.id === selfEmployeeId);

    // Sezione A per employee: dati personali, non globali
    const ownTodaySection = {
      totalEmployees: 1,
      presenti: ownTodayStatus?.status === "present" || ownTodayStatus?.status === "late" ? 1 : 0,
      assenti: ownTodayStatus?.status === "absent" ? 1 : 0,
      ferie: ownTodayStatus?.status === "vacation" ? 1 : 0,
      malattia: ownTodayStatus?.status === "sick" ? 1 : 0,
      anomalieAperte: 0,
    };

    // Grafici filtrati per il dipendente
    const ownCharts: DashboardStatsResponse["charts"] = {};
    if (chart === "ore_mensili" || chart === "all") {
      const ownEmployee = allEmployees.filter((e) => e.id === selfEmployeeId);
      ownCharts.oreMensili = await computeOreChart(
        chartMonths, scheduleMap, ownEmployee, dismissedSet, selfEmployeeId
      );
    }
    if (chart === "assenze_tipologia" || chart === "all") {
      ownCharts.assenzeTipologia = computeAssenzeChart(ownLeaves, from, to);
    }
    if (chart === "monte_ferie" || chart === "all") {
      ownCharts.monteFeriePermessi = computeMonteTrend(
        monteTrendInputs.filter((i) => i.id === selfEmployeeId),
        currentYear,
        now,
        payrollCutoffEnd,
      );
    }

    const response: DashboardStatsResponse = {
      period,
      generatedAt: new Date().toISOString(),
      isNonWorkingToday,
      nonWorkingLabel,
      today: ownTodaySection,
      kpi: ownKpi,
      charts: Object.keys(ownCharts).length > 0 ? ownCharts : undefined,
      employeesToday: ownTodayStatus ? [ownTodayStatus] : [],
      anomalieRecenti: [],
      leaveBalances: ownBalance,
      todayLeaves: todayLeavesList.filter((l) => l.employeeId === selfEmployeeId),
      upcomingLeaves: upcomingLeavesList.filter((l) => l.employeeId === selfEmployeeId),
    };
    return NextResponse.json(response);
  }

  // ── Response admin (completa) ──────────────────────────────────────
  const response: DashboardStatsResponse = {
    period,
    generatedAt: new Date().toISOString(),
    isNonWorkingToday,
    nonWorkingLabel,
    today: todaySection,
    kpi,
    charts: Object.keys(charts).length > 0 ? charts : undefined,
    employeesToday,
    anomalieRecenti,
    leaveBalances,
    todayLeaves: todayLeavesList,
    upcomingLeaves: upcomingLeavesList,
  };

  return NextResponse.json(response);
}

// ── Chart: ore mensili ───────────────────────────────────────────────

async function computeOreChart(
  months: number,
  scheduleMap: Map<string, Map<number, EmployeeScheduleDay>>,
  allEmployees: { id: string; contractType: string; hireDate: Date | null; terminationDate: Date | null }[],
  dismissedSet: Set<string>,
  filterEmployeeId?: string | null,
): Promise<OreChartPoint[]> {
  const now = new Date();
  const points: OreChartPoint[] = [];

  // Range = first day of (now - (months-1) months) → last day of current month
  const earliestMonthFirst = new Date(now.getFullYear(), now.getMonth() - (months - 1), 1);
  const latestMonthLast = new Date(now.getFullYear(), now.getMonth() + 1, 0);
  const rangeFrom =
    `${earliestMonthFirst.getFullYear()}-` +
    `${String(earliestMonthFirst.getMonth() + 1).padStart(2, "0")}-01`;
  const rangeTo =
    `${latestMonthLast.getFullYear()}-` +
    `${String(latestMonthLast.getMonth() + 1).padStart(2, "0")}-` +
    `${String(latestMonthLast.getDate()).padStart(2, "0")}`;

  const recordsWhere: Record<string, unknown> = { date: { gte: rangeFrom, lte: rangeTo } };
  if (filterEmployeeId) recordsWhere.employeeId = filterEmployeeId;

  const allRecords = await prisma.attendanceRecord.findMany({
    where: recordsWhere,
    include: { employee: true },
    orderBy: [{ date: "asc" }, { declaredTime: "asc" }],
  });
  const chartAdjustments = await prisma.workTimeAdjustment.findMany({
    where: {
      deletedAt: null,
      startDate: { lte: rangeTo },
      endDate: { gte: rangeFrom },
      ...(filterEmployeeId ? { employeeId: filterEmployeeId } : {}),
    },
  });
  const chartAdjustmentsByEmp = new Map<string, typeof chartAdjustments>();
  for (const adjustment of chartAdjustments) {
    const rows = chartAdjustmentsByEmp.get(adjustment.employeeId) ?? [];
    rows.push(adjustment);
    chartAdjustmentsByEmp.set(adjustment.employeeId, rows);
  }

  const recordsByMonth = new Map<string, typeof allRecords>();
  for (const r of allRecords) {
    const ym = r.date.slice(0, 7); // 'YYYY-MM'
    const arr = recordsByMonth.get(ym) ?? [];
    arr.push(r);
    recordsByMonth.set(ym, arr);
  }

  for (let i = months - 1; i >= 0; i--) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    const y = d.getFullYear();
    const m = d.getMonth() + 1;
    const lastDay = new Date(y, m, 0).getDate();
    const ymKey = `${y}-${String(m).padStart(2, "0")}`;

    // Ore contratto: somma delle ore giornaliere di ogni dipendente per i giorni
    // lavorativi del mese, contando SOLO i giorni in cui il dipendente era attivo.
    // Il gate e' PER-GIORNO (non per-dipendente a fine mese): assunzione/cessazione
    // infra-mese vengono pro-rata, simmetrico al lato ore lavorate.
    let contratto = 0;
    for (const emp of allEmployees) {
      const empSched = scheduleMap.get(emp.id);
      for (let day = 1; day <= lastDay; day++) {
        const dateStr = `${y}-${String(m).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
        if (!isActiveOn(emp, dateStr)) continue;
        if (isNonWorkingDay(dateStr)) continue;
        const dow = getDayOfWeek(dateStr);
        const sched = empSched?.get(dow);
        if (sched) {
          contratto += effectiveScheduledMinutes(sched, dateStr, chartAdjustmentsByEmp.get(emp.id) ?? []) / 60;
        } else if (!empSched || empSched.size === 0) {
          // Nessuno schedule configurato: fallback a 8h per giorno lavorativo
          // solo se il dipendente non ha nessun giorno configurato (per non
          // contare 0 solo perche' manca un singolo giorno della settimana).
          contratto += effectiveScheduledMinutes(null, dateStr, chartAdjustmentsByEmp.get(emp.id) ?? []) / 60;
        }
        // Se ha lo schedule ma NON per questo giorno specifico della
        // settimana → non lavora quel giorno → 0 ore (non 8h fallback)
      }
    }

    // Ore lavorate: read from the in-memory map (was a per-month query before)
    const monthRecords = recordsByMonth.get(ymKey) ?? [];

    const grouped = new Map<string, DailyRecord>();
    for (const r of monthRecords) {
      const key = `${r.employeeId}-${r.date}`;
      if (!grouped.has(key)) {
        grouped.set(key, {
          employeeId: r.employeeId,
          employeeName: r.employee.displayName || r.employee.name,
          date: r.date,
          records: [],
        });
      }
      grouped.get(key)!.records.push({
        type: r.type as DailyRecord["records"][0]["type"],
        declaredTime: r.declaredTime,
        messageTime: r.messageTime,
      });
    }
    let lavorate = 0;
    for (const dr of grouped.values()) {
      const dow = getDayOfWeek(dr.date);
      const empSchedule = scheduleMap.get(dr.employeeId)?.get(dow) ?? null;
      const s = calculateDailyStats(dr, empSchedule, effectiveScheduledMinutes(empSchedule, dr.date, chartAdjustmentsByEmp.get(dr.employeeId) ?? []));
      s.anomalies = s.anomalies.filter(
        (a) => !dismissedSet.has(`${s.employeeId}|${s.date}|${a.type}|${a.description}`)
      );
      lavorate += s.hoursWorked;
    }

    points.push({
      mese: MESI_ABBR[m],
      contratto: Math.round(contratto),
      lavorate: Math.round(lavorate),
    });
  }

  return points;
}

