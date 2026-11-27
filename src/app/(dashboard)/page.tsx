"use client";

import { useCallback, useEffect, useState } from "react";
import { useSession } from "next-auth/react";
import { RefreshCw, PartyPopper, CalendarOff } from "lucide-react";
import { DashboardPeriodFilter } from "@/components/dashboard/DashboardPeriodFilter";
import { TodayOverview } from "@/components/dashboard/TodayOverview";
import { KpiGrid } from "@/components/dashboard/KpiGrid";
import { OreChart } from "@/components/dashboard/OreChart";
import { AssenzeChart } from "@/components/dashboard/AssenzeChart";
import { EmployeeStatusList } from "@/components/dashboard/EmployeeStatusList";
import { AnomalyList } from "@/components/dashboard/AnomalyList";
import { LeaveBalanceTable } from "@/components/dashboard/LeaveBalanceTable";
import { EmployeeMetricChart } from "@/components/dashboard/EmployeeMetricChart";
import { MonteTrendChart } from "@/components/dashboard/MonteTrendChart";
import { TodayLeavesBox } from "@/components/dashboard/TodayLeavesBox";
import { UpcomingLeavesBox } from "@/components/dashboard/UpcomingLeavesBox";
import { useNotificationsContext } from "@/components/NotificationsProvider";
import { InfoBanner } from "@/components/InfoBanner";
import { todayRome } from "@/lib/tz";
import type { DashboardPeriod, DashboardStatsResponse } from "@/types/dashboard";

// warning/primary tokens (hex) — used for recharts which requires actual hex values
const CHART_COLOR_WARNING = "#f59e0b";
const CHART_COLOR_PRIMARY = "#3b82f6";

export default function DashboardPage() {
  const { data: session } = useSession();
  const isAdmin = session?.user?.role === "ADMIN";
  const [period, setPeriod] = useState<DashboardPeriod>("month");
  const [data, setData] = useState<DashboardStatsResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(
        `/api/stats/dashboard?period=${period}&chart=all`
      );
      if (!res.ok) {
        setError(`Errore ${res.status}`);
        return;
      }
      setData(await res.json());
    } catch {
      setError("Errore di rete");
    } finally {
      setLoading(false);
    }
  }, [period]);

  useEffect(() => {
    load();
  }, [load]);

  // ── Live refresh via WebSocket notifications ──────────────────────
  // Quando arriva un punch (notifica real-time dal kiosk/bot), rifacciamo
  // il fetch. Usiamo lastEvent.id come trigger: cambia ad ogni nuovo evento.
  const { lastEvent } = useNotificationsContext();
  useEffect(() => {
    if (lastEvent) {
      // Aspetta 1s per dare tempo al server di persistere il record
      const t = setTimeout(load, 1000);
      return () => clearTimeout(t);
    }
  }, [lastEvent, load]);

  const todayFormatted = new Date().toLocaleDateString("it-IT", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  });

  return (
    <div className="space-y-6">
      {/* ── TOPBAR ─────────────────────────────────────────────── */}
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div>
          <h1 className="font-display text-2xl font-semibold tracking-tight text-primary">
            Dashboard
          </h1>
          <p className="mt-0.5 text-sm capitalize text-on-surface-variant">
            {todayFormatted}
          </p>
        </div>
        <div className="flex items-center gap-3">
          <DashboardPeriodFilter value={period} onChange={setPeriod} />
          <button
            type="button"
            onClick={load}
            disabled={loading}
            aria-label="Aggiorna dati dashboard"
            title="Aggiorna dati"
            className="inline-flex h-11 w-11 items-center justify-center rounded-lg bg-surface-container-high text-on-surface-variant transition-colors hover:bg-surface-container-highest focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40 disabled:cursor-not-allowed disabled:opacity-50"
          >
            <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} aria-hidden="true" />
          </button>
        </div>
      </div>

      {/* ── Error banner ────────────────────────────────────────── */}
      {error && (
        <InfoBanner kind="error" title="Errore">
          <div className="flex items-center justify-between">
            <span>{error}</span>
            <button
              onClick={load}
              className="ml-4 rounded-lg bg-error-container px-3 py-1.5 text-xs font-semibold text-on-error-container hover:opacity-80"
            >
              Riprova
            </button>
          </div>
        </InfoBanner>
      )}

      {/* ── Loading skeleton ────────────────────────────────────── */}
      {loading && !data && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            {[1, 2, 3].map((i) => (
              <div key={i} className="h-28 animate-pulse rounded-xl bg-surface-container" />
            ))}
          </div>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {[1, 2, 3, 4, 5, 6, 7, 8].map((i) => (
              <div key={i} className="h-24 animate-pulse rounded-xl bg-surface-container" />
            ))}
          </div>
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
            <div className="h-80 animate-pulse rounded-xl bg-surface-container lg:col-span-2" />
            <div className="h-80 animate-pulse rounded-xl bg-surface-container" />
          </div>
        </div>
      )}

      {/* ── Data loaded ──────────────────────────────────────────── */}
      {data && (
        <div className={`space-y-6 ${loading ? "pointer-events-none opacity-60 transition-opacity" : "transition-opacity"}`}>

          {/* Banner giorno non lavorativo */}
          {data.isNonWorkingToday && (
            <InfoBanner
              kind="info"
              icon={
                data.nonWorkingLabel === "Sabato" || data.nonWorkingLabel === "Domenica"
                  ? CalendarOff
                  : PartyPopper
              }
              title={
                data.nonWorkingLabel === "Sabato" || data.nonWorkingLabel === "Domenica"
                  ? `Oggi è ${data.nonWorkingLabel}`
                  : `Oggi è festa: ${data.nonWorkingLabel}`
              }
            >
              {data.nonWorkingLabel === "Sabato" || data.nonWorkingLabel === "Domenica"
                ? "Giorno non lavorativo — i dati di presenza e assenza non sono rilevanti."
                : "Giornata festiva nazionale — l'ufficio è chiuso."}
            </InfoBanner>
          )}

          {/* SEZIONE A — Riepilogo Oggi (solo admin) */}
          {isAdmin && <TodayOverview data={data.today} />}

          {/* SEZIONE A+ — Dettaglio ferie & permessi oggi + prossimi 14 giorni (solo admin) */}
          {isAdmin && (data.todayLeaves.length > 0 || data.upcomingLeaves.length > 0) && (
            <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
              <TodayLeavesBox leaves={data.todayLeaves} today={todayRome()} />
              <UpcomingLeavesBox leaves={data.upcomingLeaves} today={todayRome()} />
            </div>
          )}

          {/* SEZIONE B — KPI */}
          <KpiGrid kpi={data.kpi} />

          {/* SEZIONE C1 — Grafici ritardo/straordinario per dipendente (solo admin) */}
          {isAdmin && (data.charts?.ritardoPerDipendente || data.charts?.straordinarioPerDipendente) && (
            <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
              <EmployeeMetricChart
                title="Ritardo per dipendente"
                data={data.charts?.ritardoPerDipendente ?? []}
                color={CHART_COLOR_WARNING}
                emptyMessage="Nessun ritardo nel periodo"
              />
              <EmployeeMetricChart
                title="Straordinario per dipendente"
                data={data.charts?.straordinarioPerDipendente ?? []}
                color={CHART_COLOR_PRIMARY}
                emptyMessage="Nessuno straordinario nel periodo"
              />
            </div>
          )}

          {/* SEZIONE C2 — Grafici ore e assenze */}
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
            <div className="lg:col-span-2">
              <OreChart data={data.charts?.oreMensili ?? []} />
            </div>
            <div>
              <AssenzeChart data={data.charts?.assenzeTipologia ?? []} />
            </div>
          </div>

          {/* SEZIONE D — Dipendenti + Anomalie (solo admin) */}
          {isAdmin && (
            <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
              <EmployeeStatusList employees={data.employeesToday} />
              <AnomalyList anomalies={data.anomalieRecenti} />
            </div>
          )}

          {/* SEZIONE E — Andamento monte + Saldi ferie */}
          {data.charts?.monteFeriePermessi && (
            <MonteTrendChart data={data.charts.monteFeriePermessi} />
          )}
          <LeaveBalanceTable rows={data.leaveBalances} />
        </div>
      )}
    </div>
  );
}
