"use client";

import { useCallback, useEffect, useState } from "react";
import { useSession } from "next-auth/react";
import { RefreshCw, PartyPopper, CalendarOff, LayoutDashboard } from "lucide-react";
import { PageTitle } from "@/components/PageTitle";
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

const CHART_COLOR_WARNING = "var(--color-warning)";
const CHART_COLOR_PRIMARY = "var(--color-primary)";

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
      const res = await fetch(`/api/stats/dashboard?period=${period}&chart=all`);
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

  const { lastEvent } = useNotificationsContext();
  useEffect(() => {
    if (lastEvent) {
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
    <div className="mx-auto w-full max-w-[1440px] space-y-12">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div className="min-w-0">
          <PageTitle icon={LayoutDashboard} className="font-display text-2xl font-semibold tracking-display text-ink">Dashboard</PageTitle>
          <p className="mt-1 text-sm capitalize text-ink-2">{todayFormatted}</p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <DashboardPeriodFilter value={period} onChange={setPeriod} />
          <button
            type="button"
            onClick={load}
            disabled={loading}
            aria-label="Aggiorna dati dashboard"
            title="Aggiorna dati"
            className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-card border border-rule text-ink-2 transition-colors duration-150 ease-out hover:bg-paper-2 hover:text-ink active:bg-paper-3 focus-visible:outline-focus disabled:cursor-not-allowed disabled:opacity-50 motion-reduce:transition-none"
          >
            <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} strokeWidth={1.5} aria-hidden="true" />
          </button>
        </div>
      </div>

      {error && (
        <InfoBanner kind="error" title="Errore">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <span>{error}</span>
            <button
              type="button"
              onClick={load}
              className="inline-flex min-h-11 items-center rounded-card border border-error px-4 text-sm font-medium text-on-error-container transition-colors duration-150 hover:bg-error-container active:opacity-80 focus-visible:outline-focus motion-reduce:transition-none"
            >
              Riprova
            </button>
          </div>
        </InfoBanner>
      )}

      {loading && !data && (
        <div className="space-y-10" aria-busy="true" aria-label="Caricamento dashboard">
          <div className="grid border-y border-rule sm:grid-cols-3">
            {[1, 2, 3].map((i) => (
              <div key={i} className="space-y-3 border-b border-rule py-5 last:border-b-0 sm:border-b-0 sm:border-l sm:border-rule sm:px-5 sm:first:border-l-0 sm:first:pl-0">
                <div className="h-4 w-24 animate-pulse bg-paper-3" />
                <div className="h-9 w-12 animate-pulse bg-paper-3" />
                <div className="h-4 w-32 animate-pulse bg-paper-2" />
              </div>
            ))}
          </div>
          <div className="grid gap-8 xl:grid-cols-[minmax(0,1.5fr)_minmax(20rem,0.8fr)]">
            <div className="h-80 animate-pulse border-y border-rule bg-paper-2" />
            <div className="h-80 animate-pulse border-y border-rule bg-paper-2" />
          </div>
          <div className="space-y-0 border-b border-rule">
            {[1, 2, 3, 4, 5, 6].map((i) => (
              <div key={i} className="flex items-center justify-between border-t border-rule py-5">
                <div className="h-4 w-36 animate-pulse bg-paper-3" />
                <div className="h-6 w-20 animate-pulse bg-paper-2" />
              </div>
            ))}
          </div>
        </div>
      )}

      {data && (
        <div className={`space-y-12 transition-opacity duration-150 motion-reduce:transition-none ${loading ? "pointer-events-none opacity-60" : "opacity-100"}`}>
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
                ? "Giorno non lavorativo, i dati di presenza e assenza non sono rilevanti."
                : "Giornata festiva nazionale, l'ufficio è chiuso."}
            </InfoBanner>
          )}

          {isAdmin && (
            <div className="space-y-10">
              <div className="grid gap-10 xl:grid-cols-[minmax(0,1.5fr)_minmax(20rem,0.8fr)] xl:gap-8">
                <div className="min-w-0 space-y-10">
                  <TodayOverview data={data.today} />
                  <EmployeeStatusList employees={data.employeesToday} />
                </div>
                <section aria-labelledby="agenda-title" className="min-w-0 border-t border-rule pt-5 xl:border-l xl:border-t-0 xl:pl-8 xl:pt-0">
                  <h2 id="agenda-title" className="font-display text-xl font-semibold tracking-display text-ink">
                    Agenda
                  </h2>
                  <div className="mt-5 space-y-8">
                    <TodayLeavesBox leaves={data.todayLeaves} today={todayRome()} />
                    <UpcomingLeavesBox leaves={data.upcomingLeaves} today={todayRome()} />
                  </div>
                </section>
              </div>
              <AnomalyList anomalies={data.anomalieRecenti} />
            </div>
          )}

          <KpiGrid kpi={data.kpi} />

          <section aria-labelledby="hours-absences-title" className="space-y-5">
            <h2 id="hours-absences-title" className="font-display text-xl font-semibold tracking-display text-ink">
              Ore e assenze
            </h2>
            <div className="grid gap-8 xl:grid-cols-[minmax(0,1.65fr)_minmax(18rem,0.75fr)]">
              <OreChart data={data.charts?.oreMensili ?? []} />
              <AssenzeChart data={data.charts?.assenzeTipologia ?? []} />
            </div>
          </section>

          {isAdmin && (data.charts?.ritardoPerDipendente || data.charts?.straordinarioPerDipendente) && (
            <section aria-labelledby="employee-metrics-title" className="space-y-5">
              <h2 id="employee-metrics-title" className="font-display text-xl font-semibold tracking-display text-ink">
                Ritardi e straordinario
              </h2>
              <div className="grid gap-8 xl:grid-cols-[minmax(0,1.15fr)_minmax(0,0.85fr)]">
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
            </section>
          )}

          {data.charts?.monteFeriePermessi && <MonteTrendChart data={data.charts.monteFeriePermessi} />}
          <LeaveBalanceTable rows={data.leaveBalances} />
        </div>
      )}
    </div>
  );
}
