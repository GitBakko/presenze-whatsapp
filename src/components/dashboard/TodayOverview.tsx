"use client";

import type { DashboardStatsResponse } from "@/types/dashboard";

export function TodayOverview({ data }: { data: DashboardStatsResponse["today"] }) {
  return (
    <section aria-labelledby="today-overview-title">
      <h2 id="today-overview-title" className="font-display text-xl font-semibold tracking-display text-ink">
        Presenze di oggi
      </h2>
      <dl className="mt-4 grid border-y border-rule sm:grid-cols-3">
        <div className="border-b border-rule py-4 sm:border-b-0 sm:py-5">
          <dt className="text-sm text-ink-2">Presenti oggi</dt>
          <dd className="mt-1 font-display text-3xl font-semibold tabular-nums text-ink">
            {data.presenti}
          </dd>
          <dd className="mt-1 text-sm text-ink-2">su {data.totalEmployees} dipendenti</dd>
          {(data.ferie > 0 || data.malattia > 0) && (
            <dd className="mt-2 space-y-0.5 text-xs text-muted">
              {data.ferie > 0 && <span className="block">{data.ferie} in ferie</span>}
              {data.malattia > 0 && <span className="block">{data.malattia} in malattia</span>}
            </dd>
          )}
        </div>
        <div className="border-b border-rule py-4 sm:border-b-0 sm:border-l sm:border-rule sm:px-5 sm:py-5">
          <dt className="text-sm text-ink-2">Assenti</dt>
          <dd className={`mt-1 font-display text-3xl font-semibold tabular-nums ${data.assenti > 0 ? "text-error" : "text-ink"}`}>
            {data.assenti}
          </dd>
          <dd className="mt-1 text-sm text-ink-2">senza giustificazione</dd>
        </div>
        <div className="py-4 sm:border-l sm:border-rule sm:pl-5 sm:py-5">
          <dt className="text-sm text-ink-2">Anomalie da verificare</dt>
          <dd className={`mt-1 font-display text-3xl font-semibold tabular-nums ${data.anomalieAperte > 0 ? "text-warning" : "text-ink"}`}>
            {data.anomalieAperte}
          </dd>
          <dd className="mt-1 text-sm text-ink-2">dai giorni precedenti</dd>
        </div>
      </dl>
    </section>
  );
}
