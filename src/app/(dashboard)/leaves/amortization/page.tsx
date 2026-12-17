"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { toast } from "sonner";
import { RefreshCw, ChevronLeft, Trash2, CalendarClock } from "lucide-react";
import { PageTitle } from "@/components/PageTitle";
import { useConfirm } from "@/components/ConfirmProvider";
import { useNotificationsContext } from "@/components/NotificationsProvider";
import { todayRome } from "@/lib/tz";
import { PlanByEmployee, type PlanEmployee, type PlanDay, type PlanExclusion } from "./_components/PlanByEmployee";

export default function AmortizationPage() {
  const confirm = useConfirm();
  const { lastEvent } = useNotificationsContext();
  const [employees, setEmployees] = useState<PlanEmployee[]>([]);
  const [months, setMonths] = useState<string[]>([]);
  const [currentMonthLabel, setCurrentMonthLabel] = useState<string | null>(null);
  const [year, setYear] = useState<number>(new Date().getFullYear());
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [predictorEnabled, setPredictorEnabled] = useState(true);
  const [employeeFilter, setEmployeeFilter] = useState("");

  const fetchPlan = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/leaves/predictor/plan");
      if (res.ok) {
        const data = await res.json();
        setPredictorEnabled(data.predictorEnabled ?? true);
        setEmployees(data.employees ?? []);
        setMonths(data.months ?? []);
        setCurrentMonthLabel(data.currentMonthLabel ?? null);
        setYear(data.year ?? new Date().getFullYear());
      } else {
        const err = await res.json().catch(() => ({}));
        toast.error(err.error || `Errore ${res.status}`);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchPlan();
  }, [fetchPlan]);

  // Refresh on any leave event coming over the notifications bus.
  useEffect(() => {
    if (lastEvent && lastEvent.action.startsWith("LEAVE")) fetchPlan();
  }, [lastEvent, fetchPlan]);

  // Dates where ≥2 employees are planned off → highlight as collisions.
  const collisionDates = useMemo(() => {
    const count = new Map<string, number>();
    for (const e of employees) for (const d of e.days) count.set(d.date, (count.get(d.date) ?? 0) + 1);
    const set = new Set<string>();
    for (const [date, n] of count) if (n >= 2) set.add(date);
    return set;
  }, [employees]);

  async function togglePredictor(enabled: boolean) {
    setBusy(true);
    try {
      const res = await fetch("/api/leaves/predictor/settings", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ enabled }),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        toast.error(err.error || "Salvataggio impostazione non riuscito");
        return;
      }
      setPredictorEnabled(enabled);
      toast.success(enabled ? "Predittore attivato per il tenant" : "Predittore disabilitato per il tenant");
      if (enabled) await fetchPlan();
      else {
        setEmployees([]);
        setMonths([]);
        setCurrentMonthLabel(null);
      }
    } finally {
      setBusy(false);
    }
  }

  async function recompute() {
    setBusy(true);
    try {
      const res = await fetch("/api/leaves/predictor/recompute", { method: "POST" });
      if (res.ok) {
        const data = await res.json();
        toast.success(`Piano ricalcolato: ${data.created} giorni generati`);
        await fetchPlan();
      } else {
        const err = await res.json().catch(() => ({}));
        toast.error(err.error || `Errore ${res.status}`);
      }
    } finally {
      setBusy(false);
    }
  }

  async function confirmDay(id: string) {
    setBusy(true);
    try {
      const res = await fetch(`/api/leaves/${id}/confirm`, { method: "POST" });
      if (res.ok) await fetchPlan();
      else {
        const err = await res.json().catch(() => ({}));
        toast.error(err.error || `Errore ${res.status}`);
      }
    } finally {
      setBusy(false);
    }
  }

  async function rescheduleDay(day: PlanDay) {
    const ok = await confirm({
      title: "Rischedula giorno",
      message: day.confirmedAt
        ? `Il giorno ${day.date} è già CONFERMATO: rischedulandolo verrà annullato (il dipendente riceverà l'avviso di annullamento) ed escluso definitivamente; il predittore ricollocherà la feria su un'altra data.`
        : `Il dipendente non può fare ferie il ${day.date}? Il giorno verrà escluso definitivamente e il predittore ricollocherà la feria su un'altra data (i giorni non ancora confermati possono essere ridistribuiti).`,
      confirmLabel: "Rischedula",
      danger: !!day.confirmedAt,
    });
    if (!ok) return;
    setBusy(true);
    try {
      const res = await fetch(`/api/leaves/predictor/${day.id}/reschedule`, { method: "POST" });
      if (res.ok) {
        const data = await res.json();
        toast.success(`Giorno ${data.excludedDate} escluso, piano ricalcolato (${data.created} giorni)`);
        await fetchPlan();
      } else {
        const err = await res.json().catch(() => ({}));
        toast.error(err.error || `Errore ${res.status}`);
      }
    } finally {
      setBusy(false);
    }
  }

  async function removeExclusion(x: PlanExclusion) {
    setBusy(true);
    try {
      const res = await fetch(`/api/leaves/predictor/exclusions/${x.id}`, { method: "DELETE" });
      if (res.ok) {
        toast.success(`Esclusione ${x.date} rimossa. Usa "Ricalcola" per riutilizzare il giorno.`);
        await fetchPlan();
      } else {
        const err = await res.json().catch(() => ({}));
        toast.error(err.error || `Errore ${res.status}`);
      }
    } finally {
      setBusy(false);
    }
  }

  async function cancelDay(day: PlanDay) {
    const ok = await confirm({
      title: "Cancella giorno predittore",
      message: `Cancellare il giorno ${day.date}? Usa questa azione se il dipendente non ha potuto goderne.`,
      confirmLabel: "Cancella",
      danger: true,
    });
    if (!ok) return;
    setBusy(true);
    try {
      const res = await fetch(`/api/leaves/${day.id}`, { method: "DELETE" });
      if (res.ok) await fetchPlan();
      else {
        const err = await res.json().catch(() => ({}));
        toast.error(err.error || `Errore ${res.status}`);
      }
    } finally {
      setBusy(false);
    }
  }

  async function deletePlan(emp?: PlanEmployee) {
    const today = todayRome();
    const scope = emp ? [emp] : employees;
    const future = scope.flatMap((e) => e.days).filter((d) => d.date > today);
    if (future.length === 0) return;
    const confirmedCount = future.filter((d) => d.confirmedAt).length;
    const ok = await confirm({
      title: emp ? `Elimina piano di ${emp.name}` : "Elimina piano predittore",
      message:
        `Verranno eliminati ${future.length} giorni futuri generati dal predittore` +
        (confirmedCount > 0
          ? `, di cui ${confirmedCount} già confermati (i dipendenti riceveranno l'avviso di annullamento)`
          : "") +
        ". I giorni passati restano. Continuare?",
      confirmLabel: "Elimina",
      danger: true,
    });
    if (!ok) return;
    setBusy(true);
    try {
      const qs = emp ? `?employeeId=${emp.employeeId}` : "";
      const res = await fetch(`/api/leaves/predictor/plan${qs}`, { method: "DELETE" });
      if (res.ok) {
        const data = await res.json();
        toast.success(`${data.deleted} giorni del predittore eliminati`);
        await fetchPlan();
      } else {
        const err = await res.json().catch(() => ({}));
        toast.error(err.error || `Errore ${res.status}`);
      }
    } finally {
      setBusy(false);
    }
  }

  async function confirmAll(emp: PlanEmployee) {
    const unconfirmed = emp.days.filter((d) => !d.confirmedAt);
    if (unconfirmed.length === 0) return;
    setBusy(true);
    try {
      const results = await Promise.all(
        unconfirmed.map((d) => fetch(`/api/leaves/${d.id}/confirm`, { method: "POST" })),
      );
      const failed = results.filter((r) => !r.ok).length;
      if (failed === 0) toast.success(`${unconfirmed.length} giorni confermati`);
      else toast.error(`${failed} conferme non riuscite`);
      await fetchPlan();
    } finally {
      setBusy(false);
    }
  }

  const totalPlanned = employees.reduce((s, e) => s + e.days.length, 0);
  const totalToConfirm = employees.reduce((s, e) => s + e.days.filter((d) => !d.confirmedAt).length, 0);
  const today = todayRome();
  const hasFutureDays = employees.some((e) => e.days.some((d) => d.date > today));
  const visibleEmployees = employeeFilter
    ? employees.filter((e) => e.employeeId === employeeFilter)
    : employees;

  return (
    <div className="space-y-8 font-body">
      <header className="flex flex-col gap-5 border-b border-outline-variant/50 pb-6 xl:flex-row xl:items-end xl:justify-between">
        <div className="min-w-0">
          <Link href="/leaves" className="mb-2 inline-flex min-h-11 items-center gap-2 text-sm font-medium text-primary transition-colors hover:text-primary-container hover:underline">
            <ChevronLeft className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" /> Ferie
          </Link>
          <PageTitle icon={CalendarClock} className="font-display text-2xl font-semibold tracking-display text-on-surface">
            Piano ammortamento {year}
          </PageTitle>
          <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-sm text-on-surface-variant">
            <span className="tabular-nums">{totalPlanned} giorni pianificati</span>
            <span className="border-l border-outline-variant/60 pl-4 tabular-nums">{totalToConfirm} da confermare</span>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <label className="inline-flex min-h-11 items-center gap-2 rounded-lg border border-outline-variant/60 px-3 text-sm font-medium text-on-surface">
            Predittore tenant
            <input
              type="checkbox"
              name="predictor-tenant-enabled"
              checked={predictorEnabled}
              disabled={busy}
              onChange={(event) => togglePredictor(event.target.checked)}
              className="h-5 w-5 rounded border-outline-variant text-primary focus-visible:ring-2 focus-visible:ring-primary/40"
            />
          </label>
          {predictorEnabled && employees.length > 1 && (
            <select
              name="plan-employee-filter"
              autoComplete="off"
              value={employeeFilter}
              onChange={(e) => setEmployeeFilter(e.target.value)}
              aria-label="Filtra per dipendente"
              className="min-h-11 rounded-lg border border-outline-variant/60 bg-surface-container-lowest px-3 text-base text-on-surface transition-colors focus:border-primary sm:text-sm"
            >
              <option value="">Tutti i dipendenti</option>
              {employees.map((e) => (
                <option key={e.employeeId} value={e.employeeId}>{e.name}</option>
              ))}
            </select>
          )}
          <button
            type="button"
            onClick={recompute}
            disabled={busy || !predictorEnabled}
            aria-busy={busy}
            className="inline-flex min-h-11 items-center justify-center gap-2 rounded-lg bg-primary px-4 text-sm font-semibold text-on-primary transition-colors hover:bg-primary-container active:bg-primary/90 disabled:cursor-not-allowed disabled:opacity-55"
          >
            <RefreshCw className={`h-4 w-4 ${busy ? "motion-safe:animate-spin" : ""}`} strokeWidth={1.5} aria-hidden="true" />
            Ricalcola
          </button>
          {hasFutureDays && (
            <button
              type="button"
              onClick={() => deletePlan()}
              disabled={busy}
              title="Elimina tutti i giorni futuri del predittore (anche confermati)"
              className="inline-flex min-h-11 items-center justify-center gap-2 rounded-lg border border-error/40 px-4 text-sm font-medium text-error transition-colors hover:bg-error-container/40 active:bg-error-container/60 disabled:cursor-not-allowed disabled:opacity-55"
            >
              <Trash2 className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" />
              Elimina piano
            </button>
          )}
        </div>
      </header>

      {!predictorEnabled ? (
        <div className="border-y border-dashed border-outline-variant/60 px-4 py-12 text-center text-sm text-on-surface-variant">
          Predittore disabilitato per questo tenant. Non verranno generati o ricalcolati giorni automaticamente; le richieste già presenti restano invariate.
        </div>
      ) : loading ? (
        <div className="border-y border-outline-variant/50 px-4 py-16 text-center text-sm text-on-surface-variant" role="status">
          Caricamento…
        </div>
      ) : employees.length === 0 ? (
        <div className="border-y border-dashed border-outline-variant/60 px-4 py-12 text-center text-sm text-on-surface-variant">
          Nessun dipendente con predittore attivo. Abilita il predittore dal profilo di un dipendente
          (Modifica, &quot;Predittore ammortamento ferie&quot;).
        </div>
      ) : (
        <div className="space-y-10">
          {visibleEmployees.map((emp) => (
            <PlanByEmployee
              key={emp.employeeId}
              emp={emp}
              months={months}
              currentMonthLabel={currentMonthLabel}
              collisionDates={collisionDates}
              busy={busy}
              onConfirm={confirmDay}
              onCancel={cancelDay}
              onReschedule={rescheduleDay}
              onConfirmAll={confirmAll}
              onDeleteAll={deletePlan}
              onRemoveExclusion={removeExclusion}
            />
          ))}
        </div>
      )}
    </div>
  );
}
