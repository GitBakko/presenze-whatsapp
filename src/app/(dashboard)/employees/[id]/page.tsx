"use client";

import { useEffect, useState, useCallback, useMemo } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import Image from "next/image";
import { toast } from "sonner";
import { hoursToHHMM, minutesToHHMM, formatDate } from "@/lib/formatTime";
import { useConfirm } from "@/components/ConfirmProvider";
import {
  Clock, Coffee, Flame, AlertTriangle,
  DoorOpen, Home, Timer, X, Hourglass, CheckCircle2,
  Pencil, Save, Trash2, Plus, ChevronLeft, ChevronRight, CircleCheck,
} from "lucide-react";
import { Breadcrumb } from "@/components/Breadcrumb";
import { PageTitle } from "@/components/PageTitle";
import { Users } from "lucide-react";
import { todayRome } from "@/lib/tz";
import type { ReactNode } from "react";

interface DailyStat {
  employeeId: string;
  employeeName: string;
  date: string;
  entries: string[];
  exits: string[];
  hoursWorked: number;
  pauseMinutes: number;
  morningDelay: number;
  afternoonDelay: number;
  overtime: number;
  hasAnomaly: boolean;
  anomalies: { type: string; description: string }[];
  pauses: { start: string; end: string; minutes: number }[];
  overtimeBlocks: { start: string; end: string; minutes: number; explicit: boolean }[];
}

interface EmployeeProfile {
  displayName: string | null;
  avatarUrl: string | null;
}

interface LeaveEvent {
  type: string;
  typeLabel: string;
  status: string;
  hours?: number | null;
}

interface DayRecord {
  id: string;
  type: string;
  declaredTime: string;
}

const TYPE_LABELS: Record<string, string> = {
  ENTRY: "Entrata",
  EXIT: "Uscita",
  PAUSE_START: "Inizio pausa",
  PAUSE_END: "Fine pausa",
  OVERTIME_START: "Inizio straordinario",
  OVERTIME_END: "Fine straordinario",
};

function getDaysInMonth(year: number, month: number): number {
  return new Date(year, month, 0).getDate();
}

function getFirstDayOfWeek(year: number, month: number): number {
  const d = new Date(year, month - 1, 1).getDay();
  return d === 0 ? 7 : d;
}

const WEEKDAYS = ["Lun", "Mar", "Mer", "Gio", "Ven", "Sab", "Dom"];

const MONTH_NAMES = [
  "Gennaio", "Febbraio", "Marzo", "Aprile", "Maggio", "Giugno",
  "Luglio", "Agosto", "Settembre", "Ottobre", "Novembre", "Dicembre",
];

const controlClass = "inline-flex min-h-11 items-center justify-center gap-2 whitespace-nowrap rounded-sm border border-outline-variant bg-surface-container-lowest px-3 text-sm font-medium text-on-surface transition-colors hover:bg-surface-container-low focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus active:bg-surface-container disabled:cursor-not-allowed disabled:opacity-50";
const primaryControlClass = "inline-flex min-h-11 items-center justify-center gap-2 whitespace-nowrap rounded-sm bg-primary px-4 text-sm font-medium text-on-primary transition-colors hover:bg-primary-container focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus active:bg-primary-container disabled:cursor-not-allowed disabled:opacity-50";
const recordInputClass = "min-h-11 min-w-0 rounded-sm border border-outline bg-surface-container-lowest px-2 text-base text-on-surface outline-2 outline-transparent outline-offset-[-3px] focus-visible:outline-focus sm:text-sm";

export default function EmployeeDetailPage() {
  const confirm = useConfirm();
  const { id } = useParams<{ id: string }>();
  const [month, setMonth] = useState(() => {
    const now = new Date();
    return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
  });
  const [data, setData] = useState<DailyStat[]>([]);
  const [profile, setProfile] = useState<EmployeeProfile | null>(null);
  const [employeeName, setEmployeeName] = useState("");
  const [loading, setLoading] = useState(true);
  const [selectedDay, setSelectedDay] = useState<DailyStat | null>(null);
  const [leaveBalance, setLeaveBalance] = useState<{
    vacationRemaining: number; vacationAccrued: number; vacationUsed: number;
    vacationUsedPast?: number; vacationFutureHuman?: number; vacationFuturePredictor?: number;
    rolRemaining: number; rolAccrued: number; rolUsed: number;
    rolUsedPast?: number; rolFutureHuman?: number; rolFuturePredictor?: number;
    sickDays: number; weeklyHours: number; contractType: string;
  } | null>(null);
  const [leaveMap, setLeaveMap] = useState<Map<string, LeaveEvent[]>>(new Map());
  const [editingRecords, setEditingRecords] = useState<DayRecord[] | null>(null);
  const [savingRecords, setSavingRecords] = useState(false);

  const [y, m] = month.split("-").map(Number);
  const from = `${y}-${String(m).padStart(2, "0")}-01`;
  const lastDay = getDaysInMonth(y, m);
  const to = `${y}-${String(m).padStart(2, "0")}-${lastDay}`;

  const load = useCallback(() => {
    setLoading(true);
    const monthStr = `${y}-${String(m).padStart(2, "0")}`;
    Promise.all([
      fetch(`/api/attendance?from=${from}&to=${to}&employeeId=${id}`).then((r) => r.json()).catch(() => []),
      fetch(`/api/employees/${id}`).then((r) => r.json()).catch(() => null),
      fetch(`/api/leaves/balance/${id}`).then((r) => r.ok ? r.json() : null).catch(() => null),
      fetch(`/api/leaves/calendar?month=${monthStr}`).then((r) => r.ok ? r.json() : null).catch(() => null),
    ])
      .then(([stats, emp, bal, cal]: [DailyStat[], EmployeeProfile & { name: string }, typeof leaveBalance, { calendar: { date: string; events: { employeeId: string; type: string; typeLabel: string; status: string; hours?: number | null }[] }[] } | null]) => {
        setData(stats);
        setSelectedDay((prev) => {
          if (!prev) return null;
          return stats.find((s) => s.date === prev.date) ?? null;
        });
        setProfile(emp);
        setEmployeeName(emp.displayName || emp.name || (stats[0]?.employeeName ?? ""));
        setLeaveBalance(bal);
        const lm = new Map<string, LeaveEvent[]>();
        if (cal?.calendar) {
          for (const day of cal.calendar) {
            const evts = day.events.filter((e) => e.employeeId === id);
            if (evts.length > 0) lm.set(day.date, evts);
          }
        }
        setLeaveMap(lm);
      })
      .finally(() => setLoading(false));
  }, [from, to, id, m, y]);

  useEffect(() => { load(); }, [load]);

  const totalHours = useMemo(() => data.reduce((s, d) => s + d.hoursWorked, 0), [data]);
  const totalPause = useMemo(() => data.reduce((s, d) => s + d.pauseMinutes, 0), [data]);
  const totalOvertime = useMemo(() => data.reduce((s, d) => s + d.overtime, 0), [data]);
  const totalDelayDays = useMemo(() => data.filter((d) => d.morningDelay + d.afternoonDelay > 0).length, [data]);
  const totalAnomalies = useMemo(() => data.filter((d) => d.hasAnomaly).length, [data]);

  const dateMap = useMemo(() => {
    const m = new Map<string, DailyStat>();
    for (const d of data) m.set(d.date, d);
    return m;
  }, [data]);

  const firstWeekday = getFirstDayOfWeek(y, m);
  const totalDays = getDaysInMonth(y, m);
  const today = todayRome();

  const calendarCells = useMemo<(number | null)[]>(() => {
    const cells: (number | null)[] = [];
    for (let i = 1; i < firstWeekday; i++) cells.push(null);
    for (let d = 1; d <= totalDays; d++) cells.push(d);
    while (cells.length % 7 !== 0) cells.push(null);
    return cells;
  }, [firstWeekday, totalDays]);

  const navigateMonth = (dir: -1 | 1) => {
    let nm = m + dir;
    let ny = y;
    if (nm < 1) { nm = 12; ny--; }
    if (nm > 12) { nm = 1; ny++; }
    setMonth(`${ny}-${String(nm).padStart(2, "0")}`);
    setSelectedDay(null);
  };

  const initials = employeeName.split(" ").map((w) => w[0]).join("").toUpperCase().slice(0, 2);

  return (
    <div className="space-y-6">
      <header className="space-y-5 border-b border-outline-variant/60 pb-6">
        <Breadcrumb items={[
          { label: "Dipendenti", href: "/employees" },
          { label: employeeName || "Dipendente" },
        ]} />
        <div className="flex flex-col gap-5 md:flex-row md:items-end md:justify-between">
          <div className="flex min-w-0 items-center gap-4">
            {profile?.avatarUrl ? (
              <Image src={profile.avatarUrl} alt="" width={56} height={56} className="h-14 w-14 shrink-0 rounded-full object-cover ring-1 ring-outline-variant" />
            ) : (
              <div aria-hidden="true" className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full bg-primary-fixed/40 text-lg font-semibold text-primary ring-1 ring-outline-variant">
                {initials}
              </div>
            )}
            <PageTitle icon={Users} className="min-w-0 break-words font-display text-2xl font-semibold tracking-tight text-primary">{employeeName || "Dipendente"}</PageTitle>
          </div>
          <div className="flex items-center justify-between gap-2 sm:justify-start">
            <button type="button" onClick={() => navigateMonth(-1)} aria-label="Mese precedente" className={`${controlClass} w-11 px-0`}>
              <ChevronLeft className="h-5 w-5" strokeWidth={1.5} aria-hidden="true" />
            </button>
            <h2 className="min-w-0 flex-1 text-center font-display text-xl font-semibold text-on-surface sm:min-w-48 sm:flex-none">
              {MONTH_NAMES[m - 1]} {y}
            </h2>
            <button type="button" onClick={() => navigateMonth(1)} aria-label="Mese successivo" className={`${controlClass} w-11 px-0`}>
              <ChevronRight className="h-5 w-5" strokeWidth={1.5} aria-hidden="true" />
            </button>
          </div>
        </div>
      </header>

      {loading ? (
        <div className="flex min-h-64 items-center justify-center text-on-surface-variant" role="status">Caricamento…</div>
      ) : (
        <>
          <section aria-labelledby="month-summary-title">
            <h2 id="month-summary-title" className="sr-only">Riepilogo del mese</h2>
            <dl className="grid grid-cols-2 border-y border-outline-variant/60 sm:grid-cols-5">
              <SummaryMetric label="Giorni lavorati" value={String(data.length)} />
              <SummaryMetric label="Ore totali" value={hoursToHHMM(totalHours)} />
              <SummaryMetric label="Pausa totale" value={minutesToHHMM(totalPause)} />
              <SummaryMetric label="Straordinario" value={totalOvertime > 0 ? `+${hoursToHHMM(totalOvertime)}` : hoursToHHMM(0)} />
              <SummaryMetric label="Ritardi e anomalie" value={`${totalDelayDays} / ${totalAnomalies}`} tone={totalAnomalies > 0 ? "error" : "default"} className="col-span-2 sm:col-span-1" />
            </dl>
          </section>

          {leaveBalance && (
            <section aria-labelledby="leave-balance-title">
              <div className="mb-3 flex min-h-11 flex-wrap items-center justify-between gap-2">
                <h2 id="leave-balance-title" className="font-display text-lg font-semibold text-on-surface">Saldi ferie e permessi</h2>
                <Link href="/leaves" className="inline-flex min-h-11 items-center rounded-sm px-2 text-sm font-medium text-primary underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus">Gestisci</Link>
              </div>
              <dl className="grid grid-cols-2 border-y border-outline-variant/60 sm:grid-cols-4">
                <BalanceMetric label="Ferie residue" value={`${leaveBalance.vacationRemaining} gg`} negative={leaveBalance.vacationRemaining < 0}>
                  <span>Godute {leaveBalance.vacationUsedPast ?? leaveBalance.vacationUsed}</span>
                  <span>Future {leaveBalance.vacationFutureHuman ?? 0}</span>
                  {(leaveBalance.vacationFuturePredictor ?? 0) > 0 && <span>Previste {leaveBalance.vacationFuturePredictor}</span>}
                </BalanceMetric>
                <BalanceMetric label="ROL residui" value={`${leaveBalance.rolRemaining} h`} negative={leaveBalance.rolRemaining < 0}>
                  <span>Goduti {leaveBalance.rolUsedPast ?? leaveBalance.rolUsed}</span>
                  <span>Futuri {leaveBalance.rolFutureHuman ?? 0}</span>
                  {(leaveBalance.rolFuturePredictor ?? 0) > 0 && <span>Previsti {leaveBalance.rolFuturePredictor}</span>}
                </BalanceMetric>
                <BalanceMetric label="Malattia" value={`${leaveBalance.sickDays} gg`}>
                  <span>Nessun limite</span>
                </BalanceMetric>
                <BalanceMetric label="Contratto" value={leaveBalance.contractType === "FULL_TIME" ? "Full-time" : "Part-time"}>
                  <span>{leaveBalance.weeklyHours} h/settimana</span>
                </BalanceMetric>
              </dl>
            </section>
          )}

          <section aria-label={`Calendario presenze di ${MONTH_NAMES[m - 1]} ${y}`} className="overflow-hidden border-y border-outline-variant/60">
            <div className="grid grid-cols-7 border-b border-outline-variant/60 bg-surface-container-low">
              {WEEKDAYS.map((d) => (
                <div key={d} className="py-2 text-center text-xs font-medium text-on-surface-variant sm:py-3 sm:text-sm">{d}</div>
              ))}
            </div>
            <div className="grid grid-cols-7">
              {calendarCells.map((day, idx) => {
                if (day === null) {
                  return <div key={`empty-${idx}`} className="min-h-20 border-b border-r border-surface-container bg-surface-container-low/50 sm:min-h-32" />;
                }
                const dateStr = `${y}-${String(m).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
                const stat = dateMap.get(dateStr);
                const isWeekend = ((firstWeekday + day - 2) % 7) >= 5;
                const isSelected = selectedDay?.date === dateStr;
                const isToday = dateStr === today;
                const dayLeaves = leaveMap.get(dateStr) || [];

                let cellBg = isWeekend && !stat ? "bg-surface-container-low/60" : "bg-surface-container-lowest";
                if (dayLeaves.length > 0 && !stat) cellBg = "bg-primary-fixed/10";

                return (
                  <button
                    type="button"
                    key={day}
                    disabled={!stat}
                    onClick={() => { stat && setSelectedDay(stat); setEditingRecords(null); }}
                    aria-label={`${day} ${MONTH_NAMES[m - 1]} ${y}${stat ? `, ${hoursToHHMM(stat.hoursWorked)} lavorate` : ""}`}
                    className={`group relative flex min-h-20 min-w-0 flex-col overflow-hidden whitespace-nowrap border-b border-r border-surface-container p-1 text-left transition-colors focus-visible:z-10 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-focus disabled:cursor-default sm:min-h-32 sm:p-2 ${cellBg} ${stat ? "hover:bg-primary-fixed/20 active:bg-primary-fixed/30" : "cursor-default"} ${isSelected ? "z-10 bg-primary-fixed/30 ring-2 ring-inset ring-primary" : ""}`}
                  >
                    <div className="flex items-center justify-between gap-1">
                      <span className={`flex h-6 min-w-6 items-center justify-center rounded-sm px-1 text-xs font-semibold tabular-nums ${isToday ? "bg-primary text-on-primary" : "text-on-surface-variant"}`}>
                        {day}
                      </span>
                      {stat?.hasAnomaly ? (
                        <span title="Anomalia" className="text-error"><AlertTriangle className="h-3.5 w-3.5" strokeWidth={1.5} aria-hidden="true" /><span className="sr-only">Anomalia</span></span>
                      ) : stat && stat.morningDelay + stat.afternoonDelay > 0 ? (
                        <span title="Ritardo" className="text-warning"><Timer className="h-3.5 w-3.5" strokeWidth={1.5} aria-hidden="true" /><span className="sr-only">Ritardo</span></span>
                      ) : stat ? (
                        <span title="Regolare" className="text-success"><CircleCheck className="h-3.5 w-3.5" strokeWidth={1.5} aria-hidden="true" /><span className="sr-only">Regolare</span></span>
                      ) : null}
                    </div>

                    {dayLeaves.length > 0 && (
                      <div className="mt-1 space-y-1">
                        {dayLeaves.map((lv, i) => (
                          <div
                            key={i}
                            title={`${lv.typeLabel}${lv.hours ? `, ${lv.hours} ore` : ""}`}
                            className={`flex min-w-0 items-center gap-1 rounded px-1 py-0.5 text-xs font-medium leading-tight ${lv.status === "PENDING" ? "bg-warning-container/60 text-warning" : "bg-primary-fixed/30 text-primary"}`}
                          >
                            {lv.status === "PENDING" && <Hourglass className="h-3 w-3 shrink-0" strokeWidth={1.5} aria-hidden="true" />}
                            <span className="truncate">{lv.typeLabel}</span>
                            {lv.hours ? <span className="hidden tabular-nums lg:inline">({lv.hours}h)</span> : null}
                          </div>
                        ))}
                      </div>
                    )}

                    {stat && (
                      <div className="mt-auto pt-1">
                        <div className="text-xs font-semibold tabular-nums text-on-surface sm:text-sm">{hoursToHHMM(stat.hoursWorked)}</div>
                        <div className="mt-1 hidden flex-wrap gap-x-2 gap-y-0.5 sm:flex">
                          {stat.pauseMinutes > 0 && (
                            <span className="inline-flex items-center gap-1 text-xs font-medium tabular-nums text-on-surface-variant"><Coffee className="h-3 w-3" strokeWidth={1.5} aria-hidden="true" />{minutesToHHMM(stat.pauseMinutes)}</span>
                          )}
                          {stat.overtime > 0 && <span className="text-xs font-medium tabular-nums text-primary">+{hoursToHHMM(stat.overtime)}</span>}
                          {(stat.morningDelay > 0 || stat.afternoonDelay > 0) && (
                            <span className="inline-flex items-center gap-1 text-xs font-medium tabular-nums text-warning"><Timer className="h-3 w-3" strokeWidth={1.5} aria-hidden="true" />{minutesToHHMM(stat.morningDelay + stat.afternoonDelay)}</span>
                          )}
                        </div>
                        {stat.entries.length > 0 && (
                          <div className="mt-1 hidden space-y-0.5 text-xs tabular-nums text-on-surface-variant md:block">
                            <div>M: {stat.entries[0] ?? "?"} - {stat.exits[0] ?? "?"}</div>
                            {(stat.entries[1] || stat.exits[1]) && <div>P: {stat.entries[1] ?? "?"} - {stat.exits[1] ?? "?"}</div>}
                          </div>
                        )}
                      </div>
                    )}
                  </button>
                );
              })}
            </div>
          </section>

          <ul className="flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-on-surface-variant" aria-label="Legenda del calendario">
            <li className="flex items-center gap-1.5"><CircleCheck className="h-4 w-4 text-success" strokeWidth={1.5} aria-hidden="true" />Regolare</li>
            <li className="flex items-center gap-1.5"><Timer className="h-4 w-4 text-warning" strokeWidth={1.5} aria-hidden="true" />Ritardo</li>
            <li className="flex items-center gap-1.5"><AlertTriangle className="h-4 w-4 text-error" strokeWidth={1.5} aria-hidden="true" />Anomalia</li>
            <li className="flex items-center gap-1.5"><span className="rounded bg-primary-fixed/30 px-1.5 py-0.5 text-xs font-medium text-primary">Ferie</span>Approvata</li>
            <li className="flex items-center gap-1.5"><Hourglass className="h-4 w-4 text-warning" strokeWidth={1.5} aria-hidden="true" />In attesa</li>
            <li className="flex items-center gap-1.5"><span className="flex h-6 min-w-6 items-center justify-center rounded-sm bg-primary px-1 text-xs font-semibold tabular-nums text-on-primary">{Number(today.slice(-2))}</span>Oggi</li>
          </ul>

          {selectedDay && (
            <section aria-labelledby="selected-day-title" className="border-y border-outline-variant/60">
              <div className="flex min-h-16 items-center justify-between gap-4 border-b border-surface-container">
                <h2 id="selected-day-title" className="font-display text-lg font-semibold text-on-surface">{formatDate(selectedDay.date)}</h2>
                <button type="button" onClick={() => setSelectedDay(null)} aria-label="Chiudi dettaglio giorno" className="flex min-h-11 min-w-11 items-center justify-center rounded-sm text-on-surface-variant transition-colors hover:bg-surface-container-low hover:text-on-surface focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus active:bg-surface-container">
                  <X className="h-5 w-5" strokeWidth={1.5} aria-hidden="true" />
                </button>
              </div>
              <dl className="grid grid-cols-2 border-b border-surface-container sm:grid-cols-4">
                <DetailMetric icon={<DoorOpen className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" />} label="Mattina" value={selectedDay.entries[0] || selectedDay.exits[0] ? `${selectedDay.entries[0] ?? "?"} - ${selectedDay.exits[0] ?? "?"}` : "Non registrato"} />
                <DetailMetric icon={<Home className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" />} label="Pomeriggio" value={selectedDay.entries[1] || selectedDay.exits[1] ? `${selectedDay.entries[1] ?? "?"} - ${selectedDay.exits[1] ?? "?"}` : "Non registrato"} />
                <DetailMetric icon={<Clock className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" />} label="Ore lavorate" value={hoursToHHMM(selectedDay.hoursWorked)} />
                <DetailMetric icon={<Coffee className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" />} label="Pausa" value={selectedDay.pauseMinutes > 0 ? minutesToHHMM(selectedDay.pauseMinutes) : minutesToHHMM(0)} />
                <DetailMetric icon={<Timer className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" />} label="Ritardo mattina" value={selectedDay.morningDelay > 0 ? minutesToHHMM(selectedDay.morningDelay) : minutesToHHMM(0)} tone={selectedDay.morningDelay > 0 ? "warning" : "default"} />
                <DetailMetric icon={<Timer className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" />} label="Ritardo pomeriggio" value={selectedDay.afternoonDelay > 0 ? minutesToHHMM(selectedDay.afternoonDelay) : minutesToHHMM(0)} tone={selectedDay.afternoonDelay > 0 ? "warning" : "default"} />
                <DetailMetric icon={<Flame className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" />} label="Straordinario" value={selectedDay.overtime > 0 ? `+${hoursToHHMM(selectedDay.overtime)}` : hoursToHHMM(0)} tone={selectedDay.overtime > 0 ? "primary" : "default"} />
              </dl>

              {selectedDay.pauses.length > 0 && (
                <div className="border-b border-surface-container py-5">
                  <h3 className="flex items-center gap-2 text-sm font-semibold text-on-surface"><Coffee className="h-4 w-4 text-on-surface-variant" strokeWidth={1.5} aria-hidden="true" />Pause dettagliate</h3>
                  <ul className="mt-3 flex flex-wrap gap-x-6 gap-y-2 text-sm tabular-nums text-on-surface-variant">
                    {selectedDay.pauses.map((p, i) => <li key={i}>{p.start} - {p.end}<span className="ml-2 text-on-surface">({minutesToHHMM(p.minutes)})</span></li>)}
                  </ul>
                </div>
              )}

              {selectedDay.overtimeBlocks.length > 0 && (
                <div className="border-b border-surface-container py-5">
                  <h3 className="flex items-center gap-2 text-sm font-semibold text-on-surface"><Flame className="h-4 w-4 text-primary" strokeWidth={1.5} aria-hidden="true" />Straordinario</h3>
                  <ul className="mt-3 space-y-2 text-sm tabular-nums text-on-surface-variant">
                    {selectedDay.overtimeBlocks.map((o, i) => (
                      <li key={i} className="flex flex-wrap gap-x-2"><span>{o.start} - {o.end} ({minutesToHHMM(o.minutes)})</span><span className="text-primary">{o.explicit ? "Dichiarato" : "Automatico"}</span></li>
                    ))}
                  </ul>
                </div>
              )}

              {selectedDay.anomalies.length > 0 && (
                <div className="border-b border-surface-container py-5">
                  <h3 className="flex items-center gap-2 text-sm font-semibold text-error"><AlertTriangle className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" />Anomalie</h3>
                  <ul className="mt-2 divide-y divide-surface-container">
                    {selectedDay.anomalies.map((a, i) => (
                      <li key={i} className="flex min-h-11 items-center justify-between gap-3 py-1 text-sm text-on-surface">
                        <span>{a.description}</span>
                        <button
                          type="button"
                          title="Segna come corretto"
                          aria-label={`Segna come corretta: ${a.description}`}
                          className="flex min-h-11 min-w-11 shrink-0 items-center justify-center rounded-sm text-on-surface-variant transition-colors hover:bg-success-container/40 hover:text-success focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus active:bg-success-container/60"
                          onClick={(e) => {
                            e.stopPropagation();
                            fetch("/api/anomalies/dismiss", {
                              method: "POST",
                              headers: { "Content-Type": "application/json" },
                              body: JSON.stringify({
                                employeeId: selectedDay.employeeId,
                                date: selectedDay.date,
                                type: a.type,
                                description: a.description,
                              }),
                            }).then(() => load());
                          }}
                        >
                          <CheckCircle2 className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" />
                        </button>
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              <div className="py-5">
                {editingRecords === null ? (
                  <button type="button" className={controlClass} onClick={() => {
                    fetch(`/api/records?employeeId=${selectedDay.employeeId}&date=${selectedDay.date}`)
                      .then((r) => r.json())
                      .then((recs: DayRecord[]) => setEditingRecords(recs));
                  }}>
                    <Pencil className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" />Modifica orari
                  </button>
                ) : (
                  <div>
                    <h3 className="mb-4 flex items-center gap-2 text-sm font-semibold text-on-surface"><Pencil className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" />Modifica registrazioni</h3>
                    <div className="space-y-3">
                      {editingRecords.map((rec, i) => (
                        <div key={rec.id} className="grid grid-cols-[minmax(0,1fr)_minmax(0,1fr)_44px] items-center gap-2 sm:grid-cols-[minmax(160px,1fr)_140px_minmax(120px,1fr)_44px]">
                          <select
                            aria-label={`Tipo registrazione ${i + 1}`}
                            value={rec.type}
                            onChange={(e) => {
                              const updated = [...editingRecords];
                              updated[i] = { ...rec, type: e.target.value };
                              setEditingRecords(updated);
                            }}
                            className={recordInputClass}
                          >
                            {Object.entries(TYPE_LABELS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
                          </select>
                          <input
                            type="time"
                            aria-label={`Orario ${TYPE_LABELS[rec.type] || rec.type} ${i + 1}`}
                            value={rec.declaredTime}
                            onChange={(e) => {
                              const updated = [...editingRecords];
                              updated[i] = { ...rec, declaredTime: e.target.value };
                              setEditingRecords(updated);
                            }}
                            className={`${recordInputClass} tabular-nums`}
                          />
                          <span className="hidden text-sm text-on-surface-variant sm:block">{TYPE_LABELS[rec.type] || rec.type}</span>
                          <button
                            type="button"
                            title="Elimina record"
                            aria-label={`Elimina registrazione ${i + 1}`}
                            className="flex min-h-11 min-w-11 items-center justify-center rounded-sm text-on-surface-variant transition-colors hover:bg-error-container/40 hover:text-error focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus active:bg-error-container/60"
                            onClick={async () => {
                              const ok = await confirm({
                                title: "Elimina registrazione",
                                message: "Eliminare questa registrazione? Verrà rimossa al salvataggio.",
                                confirmLabel: "Elimina",
                                danger: true,
                              });
                              if (!ok) return;
                              setEditingRecords(editingRecords.filter((_, j) => j !== i));
                            }}
                          >
                            <Trash2 className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" />
                          </button>
                        </div>
                      ))}
                    </div>
                    <div className="mt-4 flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        className={primaryControlClass}
                        disabled={savingRecords}
                        aria-busy={savingRecords}
                        onClick={async () => {
                          setSavingRecords(true);
                          try {
                            const res = await fetch("/api/presenze/review/day", {
                              method: "PUT",
                              headers: { "Content-Type": "application/json" },
                              body: JSON.stringify({
                                employeeId: selectedDay.employeeId,
                                date: selectedDay.date,
                                records: editingRecords.map((rec) => ({
                                  ...(rec.id.startsWith("new-") ? {} : { id: rec.id }),
                                  type: rec.type,
                                  declaredTime: rec.declaredTime,
                                })),
                              }),
                            });
                            if (!res.ok) {
                              const e = await res.json().catch(() => ({}));
                              toast.error(e.error || "Errore nel salvataggio");
                              return;
                            }
                            toast.success("Modifiche salvate");
                            setEditingRecords(null);
                            load();
                          } catch {
                            toast.error("Errore nel salvataggio");
                          } finally {
                            setSavingRecords(false);
                          }
                        }}
                      >
                        <Save className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" />{savingRecords ? "Salvataggio…" : "Salva modifiche"}
                      </button>
                      <button type="button" className={controlClass} onClick={() => setEditingRecords(null)}>Annulla</button>
                      <button
                        type="button"
                        className={`${controlClass} border-dashed sm:ml-auto`}
                        onClick={() => {
                          setEditingRecords([
                            ...editingRecords,
                            { id: `new-${Date.now()}`, type: "ENTRY", declaredTime: "09:00" },
                          ]);
                        }}
                      >
                        <Plus className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" />Aggiungi
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </section>
          )}

          {(() => {
            const overtimeDays = data
              .filter((d) => d.overtime > 0)
              .sort((a, b) => a.date.localeCompare(b.date));
            if (overtimeDays.length === 0) return null;
            const totalOTMinutes = overtimeDays.reduce((s, d) => s + Math.round(d.overtime * 60), 0);
            return (
              <section aria-labelledby="overtime-history-title" className="border-t border-outline-variant/60 pt-5">
                <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
                  <h2 id="overtime-history-title" className="flex items-center gap-2 font-display text-lg font-semibold text-on-surface">
                    <Flame className="h-5 w-5 text-primary" strokeWidth={1.5} aria-hidden="true" />
                    Storico straordinari, {MONTH_NAMES[m - 1]} {y}
                  </h2>
                  <p className="text-sm text-on-surface-variant">Totale: <strong className="font-semibold tabular-nums text-primary">{minutesToHHMM(totalOTMinutes)}</strong></p>
                </div>
                <table className="w-full text-left text-sm">
                  <thead>
                    <tr className="border-y border-outline-variant/60">
                      <th scope="col" className="px-2 py-3 text-xs font-medium text-on-surface-variant sm:px-4 sm:text-sm">Data</th>
                      <th scope="col" className="hidden px-4 py-3 text-sm font-medium text-on-surface-variant md:table-cell">Mattina</th>
                      <th scope="col" className="hidden px-4 py-3 text-sm font-medium text-on-surface-variant md:table-cell">Pomeriggio</th>
                      <th scope="col" className="px-2 py-3 text-xs font-medium text-on-surface-variant sm:px-4 sm:text-sm">Ore lavorate</th>
                      <th scope="col" className="px-2 py-3 text-right text-xs font-medium text-on-surface-variant sm:px-4 sm:text-left sm:text-sm">Straordinario</th>
                    </tr>
                  </thead>
                  <tbody>
                    {overtimeDays.map((d) => {
                      const otMinutes = Math.round(d.overtime * 60);
                      const morning = d.entries[0] || d.exits[0] ? `${d.entries[0] ?? "?"} - ${d.exits[0] ?? "?"}` : "Non registrato";
                      const afternoon = d.entries[1] || d.exits[1] ? `${d.entries[1] ?? "?"} - ${d.exits[1] ?? "?"}` : "Non registrato";
                      return (
                        <tr
                          key={d.date}
                          tabIndex={0}
                          role="button"
                          aria-label={`Apri il dettaglio del ${formatDate(d.date)}`}
                          className="cursor-pointer border-b border-surface-container transition-colors last:border-b-0 hover:bg-surface-container-low/60 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-focus active:bg-surface-container-low"
                          onClick={() => { setSelectedDay(d); setEditingRecords(null); }}
                          onKeyDown={(event) => {
                            if (event.key === "Enter" || event.key === " ") {
                              event.preventDefault();
                              setSelectedDay(d);
                              setEditingRecords(null);
                            }
                          }}
                        >
                          <td className="px-2 py-3 font-medium text-on-surface sm:px-4">{formatDate(d.date)}</td>
                          <td className="hidden px-4 py-3 tabular-nums text-on-surface-variant md:table-cell">{morning}</td>
                          <td className="hidden px-4 py-3 tabular-nums text-on-surface-variant md:table-cell">{afternoon}</td>
                          <td className="px-2 py-3 tabular-nums text-on-surface sm:px-4">{hoursToHHMM(d.hoursWorked)}</td>
                          <td className="px-2 py-3 text-right font-semibold tabular-nums text-primary sm:px-4 sm:text-left">+{minutesToHHMM(otMinutes)}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </section>
            );
          })()}
        </>
      )}
    </div>
  );
}

function SummaryMetric({ label, value, tone = "default", className = "" }: { label: string; value: string; tone?: "default" | "error"; className?: string }) {
  return (
    <div className={`px-3 py-4 sm:px-4 ${className}`}>
      <dt className="text-xs text-on-surface-variant sm:text-sm">{label}</dt>
      <dd className={`mt-1 text-lg font-semibold tabular-nums ${tone === "error" ? "text-error" : "text-on-surface"}`}>{value}</dd>
    </div>
  );
}

function BalanceMetric({ label, value, negative = false, children }: { label: string; value: string; negative?: boolean; children: ReactNode }) {
  return (
    <div className="border-b border-surface-container px-3 py-4 odd:border-r sm:border-b-0 sm:border-r sm:last:border-r-0 sm:px-4">
      <dt className="text-xs text-on-surface-variant sm:text-sm">{label}</dt>
      <dd className={`mt-1 text-lg font-semibold tabular-nums ${negative ? "text-error" : "text-on-surface"}`}>{value}</dd>
      <dd className="mt-1 flex flex-col text-xs text-on-surface-variant">{children}</dd>
    </div>
  );
}

function DetailMetric({ icon, label, value, tone = "default" }: { icon: ReactNode; label: string; value: string; tone?: "default" | "primary" | "warning" }) {
  const colorClass = tone === "primary" ? "text-primary" : tone === "warning" ? "text-warning" : "text-on-surface";
  return (
    <div className="px-3 py-4 sm:px-4">
      <dt className="flex items-center gap-1.5 text-xs text-on-surface-variant sm:text-sm"><span className="shrink-0">{icon}</span>{label}</dt>
      <dd className={`mt-1 text-sm font-semibold tabular-nums ${colorClass}`}>{value}</dd>
    </div>
  );
}
