"use client";

import { useMemo } from "react";
import { CheckCheck, Trash2, AlertTriangle, CheckCircle2, CalendarX2, Sparkles, X } from "lucide-react";
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ReferenceLine,
  ResponsiveContainer,
} from "recharts";
import { todayRome } from "@/lib/tz";
import { PREDICTOR_STYLES } from "../../_components/types";

export interface PlanDay {
  id: string;
  date: string;
  type: string;
  hours: number | null;
  confirmedAt: string | null;
}

export interface PlanExclusion {
  id: string;
  date: string;
}

export interface PlanEmployee {
  employeeId: string;
  name: string;
  avatarUrl: string | null;
  vacationRemaining: number;
  rolRemaining: number;
  dailyH: number;
  unifiedHours: number;
  monteTodayDays: number;
  monthlyAccrualDays: number;
  /** Month-by-month unified monte (gg); null before hire month. Index = month-1. */
  trend: (number | null)[];
  pool: { vacWholeDays: number; rolWholeDays: number; scrapHours: number; totalDays: number };
  days: PlanDay[];
  exclusions: PlanExclusion[];
}

function fmtDate(d: string): string {
  const [, m, day] = d.split("-");
  return `${parseInt(day)}/${parseInt(m)}`;
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="min-w-0 border-t border-outline-variant/40 py-3 sm:px-3">
      <dt className="text-xs font-medium text-on-surface-variant">{label}</dt>
      <dd className="mt-1 text-lg font-semibold tabular-nums text-on-surface">{value}</dd>
    </div>
  );
}

function MonteSparkline({
  months,
  trend,
  currentMonthLabel,
}: {
  months: string[];
  trend: (number | null)[];
  currentMonthLabel: string | null;
}) {
  const rows = months.map((mese, i) => ({ mese, monte: trend[i] ?? null }));
  if (rows.length === 0 || rows.every((r) => r.monte === null)) return null;
  return (
    <div aria-label="Andamento mensile del monte ferie e permessi in giorni">
      <ResponsiveContainer width="100%" height={120}>
        <LineChart data={rows} margin={{ top: 8, right: 8, bottom: 0, left: -18 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="var(--color-surface-container)" vertical={false} />
          <XAxis dataKey="mese" tick={{ fontSize: 11, fill: "var(--color-on-surface-variant)" }} axisLine={false} tickLine={false} />
          <YAxis tick={{ fontSize: 11, fill: "var(--color-on-surface-variant)" }} axisLine={false} tickLine={false} width={40} />
          <Tooltip
            contentStyle={{ borderRadius: 8, border: "1px solid var(--color-outline-variant)", fontSize: 12 }}
            formatter={(value) => [`${value} gg`, "monte"]}
          />
          <ReferenceLine y={0} stroke="var(--color-outline-variant)" />
          {currentMonthLabel && (
            <ReferenceLine
              x={currentMonthLabel}
              stroke="var(--color-on-surface-variant)"
              strokeDasharray="4 3"
              label={{ value: "oggi", position: "top", fontSize: 11, fill: "var(--color-on-surface-variant)" }}
            />
          )}
          <Line type="monotone" dataKey="monte" stroke="var(--color-primary)" strokeWidth={2} dot={false} connectNulls={false} isAnimationActive={false} />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}

export function PlanByEmployee({
  emp,
  months,
  currentMonthLabel,
  collisionDates,
  busy,
  onConfirm,
  onCancel,
  onReschedule,
  onConfirmAll,
  onDeleteAll,
  onRemoveExclusion,
}: {
  emp: PlanEmployee;
  months: string[];
  currentMonthLabel: string | null;
  collisionDates: Set<string>;
  busy: boolean;
  onConfirm: (id: string) => void;
  onCancel: (day: PlanDay) => void;
  onReschedule: (day: PlanDay) => void;
  onConfirmAll: (emp: PlanEmployee) => void;
  onDeleteAll: (emp: PlanEmployee) => void;
  onRemoveExclusion: (exclusion: PlanExclusion) => void;
}) {
  const confirmed = emp.days.filter((d) => d.confirmedAt).length;
  const toConfirm = emp.days.length - confirmed;
  const today = todayRome();
  const futureDays = emp.days.filter((d) => d.date > today).length;

  const byMonth = useMemo(() => {
    const map = new Map<number, PlanDay[]>();
    for (const d of emp.days) {
      const m = parseInt(d.date.slice(5, 7), 10);
      const arr = map.get(m) ?? [];
      arr.push(d);
      map.set(m, arr);
    }
    return [...map.entries()].sort((a, b) => a[0] - b[0]);
  }, [emp.days]);

  return (
    <section aria-labelledby={`plan-employee-${emp.employeeId}`} className="border-y border-outline-variant/60 bg-surface-container-lowest">
      <div className="flex flex-col gap-3 border-b border-outline-variant/40 px-1 py-4 sm:px-4 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
          <h2 id={`plan-employee-${emp.employeeId}`} className="font-display text-lg font-semibold text-on-surface">{emp.name}</h2>
          {toConfirm > 0 ? (
            <span className="text-xs font-medium text-warning">{toConfirm} da confermare</span>
          ) : emp.days.length > 0 ? (
            <span className="inline-flex items-center gap-1 text-xs font-medium text-success">
              <CheckCircle2 className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" /> Tutti confermati
            </span>
          ) : null}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {toConfirm > 0 && (
            <button
              type="button"
              onClick={() => onConfirmAll(emp)}
              disabled={busy}
              className="inline-flex min-h-11 items-center justify-center gap-2 rounded-lg border border-primary/40 px-4 text-sm font-medium text-primary transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus hover:bg-primary/5 active:bg-primary/10 disabled:cursor-not-allowed disabled:opacity-55"
            >
              <CheckCheck className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" /> Conferma tutti
            </button>
          )}
          {futureDays > 0 && (
            <button
              type="button"
              onClick={() => onDeleteAll(emp)}
              disabled={busy}
              title="Elimina tutti i giorni futuri del predittore (anche confermati)"
              className="inline-flex min-h-11 items-center justify-center gap-2 rounded-lg border border-error/40 px-4 text-sm font-medium text-error transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus hover:bg-error-container/40 active:bg-error-container/60 disabled:cursor-not-allowed disabled:opacity-55"
            >
              <Trash2 className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" /> Elimina tutti
            </button>
          )}
        </div>
      </div>

      <dl className="grid grid-cols-2 gap-x-4 border-b border-outline-variant/40 px-1 pb-3 sm:grid-cols-4 sm:px-4 xl:grid-cols-7">
        <Stat label="Monte attuale" value={`${emp.monteTodayDays} gg`} />
        <Stat label="Accumulo mese" value={`+${emp.monthlyAccrualDays} gg`} />
        <Stat label="Ferie al 31/12" value={`${emp.vacationRemaining} gg`} />
        <Stat label="ROL al 31/12" value={`${emp.rolRemaining} h`} />
        <Stat label="Pianificati" value={`${emp.days.length}`} />
        <Stat label="Da pianificare" value={`${emp.pool.totalDays} gg`} />
        <Stat label="Scarto" value={`${emp.pool.scrapHours} h`} />
      </dl>

      <div className="border-b border-outline-variant/40 px-1 pb-2 pt-4 sm:px-4">
        <h3 className="mb-2 text-sm font-medium text-on-surface-variant">
          Andamento monte (gg), decrescita con il piano
        </h3>
        <MonteSparkline months={months} trend={emp.trend} currentMonthLabel={currentMonthLabel} />
      </div>

      {emp.exclusions.length > 0 && (
        <div className="flex flex-wrap items-center gap-2 border-b border-outline-variant/40 px-1 py-3 sm:px-4">
          <span className="pr-2 text-xs font-medium text-on-surface-variant">Giorni esclusi</span>
          {emp.exclusions.map((x) => (
            <span
              key={x.id}
              className="inline-flex min-h-11 items-center gap-1 rounded-lg bg-surface-container-low pl-3 text-xs font-medium tabular-nums text-on-surface-variant"
              title="Il predittore non pianifica su questo giorno"
            >
              <CalendarX2 className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" /> {fmtDate(x.date)}
              <button
                type="button"
                onClick={() => onRemoveExclusion(x)}
                disabled={busy}
                aria-label={`Rimuovi esclusione ${x.date}`}
                title="Rendi di nuovo pianificabile"
                className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-lg text-on-surface-variant transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus hover:bg-surface-container-high hover:text-error active:bg-surface-container-highest disabled:cursor-not-allowed disabled:opacity-55"
              >
                <X className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" />
              </button>
            </span>
          ))}
        </div>
      )}

      {emp.days.length === 0 ? (
        <div className="px-1 py-6 text-center text-sm text-on-surface-variant sm:px-4">
          Nessun giorno pianificato. Usa &quot;Ricalcola&quot; per generare il piano.
        </div>
      ) : (
        byMonth.map(([monthNum, days]) => {
          const label = months[monthNum - 1] ?? String(monthNum);
          const endOfMonthMonte = emp.trend[monthNum - 1];
          const isCurrentMonth = label === currentMonthLabel;
          return (
            <div key={monthNum}>
              <div className="flex flex-col gap-1 border-b border-surface-container-low bg-surface-container-low/40 px-1 py-3 sm:px-4 lg:flex-row lg:items-center lg:justify-between">
                <h3 className="text-sm font-semibold capitalize text-on-surface">{label}</h3>
                <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs tabular-nums text-on-surface-variant">
                  <span>{days.length} gg pianificati</span>
                  <span>+{emp.monthlyAccrualDays} gg maturati</span>
                  {endOfMonthMonte != null && <span>Monte {isCurrentMonth ? "oggi" : "a fine mese"} ≈ <strong className="font-semibold text-on-surface">{endOfMonthMonte} gg</strong></span>}
                </div>
              </div>
              <ul className="divide-y divide-surface-container-low">
                {days.map((d) => {
                  const isCollision = collisionDates.has(d.date);
                  const isFuture = d.date > today;
                  return (
                    <li key={d.id} className="flex flex-col gap-2 px-1 py-3 sm:px-4 md:flex-row md:items-center md:justify-between">
                      <div className="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-2">
                        <span className="w-14 text-sm font-semibold tabular-nums text-on-surface">{fmtDate(d.date)}</span>
                        <span className={`inline-flex items-center gap-1 rounded-sm px-2 py-1 text-xs font-medium ${d.confirmedAt ? PREDICTOR_STYLES.confirmed : PREDICTOR_STYLES.unconfirmed}`}>
                          <Sparkles className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" /> Ferie
                        </span>
                        {isCollision && (
                          <span className="inline-flex items-center gap-1 text-xs font-medium text-warning" title="Più dipendenti in ferie in questo giorno">
                            <AlertTriangle className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" /> Collisione
                          </span>
                        )}
                        {d.confirmedAt && (
                          <span className="inline-flex items-center gap-1 text-xs font-medium text-success">
                            <CheckCircle2 className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" /> Confermato
                          </span>
                        )}
                      </div>
                      <div className="flex shrink-0 items-center justify-end gap-1">
                        {!d.confirmedAt && (
                          <button
                            type="button"
                            onClick={() => onConfirm(d.id)}
                            disabled={busy}
                            aria-label="Conferma giorno"
                            title="Conferma"
                            className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-lg text-success transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus hover:bg-success-container/40 active:bg-success-container/60 disabled:cursor-not-allowed disabled:opacity-55"
                          >
                            <CheckCheck className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" />
                          </button>
                        )}
                        {isFuture && (
                          <button
                            type="button"
                            onClick={() => onReschedule(d)}
                            disabled={busy}
                            aria-label="Rischedula giorno"
                            title="Rischedula (il dipendente non può quel giorno)"
                            className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-lg text-on-surface-variant transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus hover:bg-tertiary-container/15 hover:text-tertiary active:bg-tertiary-container/25 disabled:cursor-not-allowed disabled:opacity-55"
                          >
                            <CalendarX2 className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" />
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => onCancel(d)}
                          disabled={busy}
                          aria-label="Cancella giorno"
                          title="Cancella (non goduto)"
                          className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-lg text-on-surface-variant transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus hover:bg-error-container/40 hover:text-error active:bg-error-container/60 disabled:cursor-not-allowed disabled:opacity-55"
                        >
                          <Trash2 className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" />
                        </button>
                      </div>
                    </li>
                  );
                })}
              </ul>
            </div>
          );
        })
      )}
    </section>
  );
}
