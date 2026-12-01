"use client";

import Link from "next/link";
import { AlertTriangle, HelpCircle, RefreshCw } from "lucide-react";
import { todayRome } from "@/lib/tz";
import type { AnomalyRecent } from "@/types/dashboard";

const SEVERITY_STYLE: Record<number, string> = {
  2: "text-error",
  1: "text-warning",
  0: "text-accent",
};

function relativeDate(dateStr: string): string {
  const today = todayRome();
  if (dateStr === today) return "oggi";
  const yesterday = new Date();
  yesterday.setDate(yesterday.getDate() - 1);
  if (dateStr === todayRome(yesterday)) return "ieri";
  const [, m, d] = dateStr.split("-");
  return `${parseInt(d)}/${parseInt(m)}`;
}

function typeIcon(type: string) {
  if (type.includes("MISSING")) return HelpCircle;
  if (type.includes("MISMATCH")) return RefreshCw;
  return AlertTriangle;
}

export function AnomalyList({ anomalies }: { anomalies: AnomalyRecent[] }) {
  return (
    <section aria-labelledby="anomaly-list-title">
      <div className="flex items-center justify-between gap-4">
        <h2 id="anomaly-list-title" className="font-display text-xl font-semibold tracking-display text-ink">
          Anomalie da verificare
        </h2>
        <Link
          href="/anomalies"
          className="inline-flex min-h-11 shrink-0 items-center text-sm font-medium text-accent underline-offset-4 hover:underline active:text-ink focus-visible:outline-focus aria-disabled:pointer-events-none aria-disabled:opacity-55"
        >
          Tutte le anomalie
        </Link>
      </div>
      {anomalies.length === 0 ? (
        <p className="mt-3 border-y border-rule py-6 text-sm text-muted">Nessuna anomalia aperta</p>
      ) : (
        <ul className="mt-3 border-t border-rule">
          {anomalies.map((a) => {
            const Icon = typeIcon(a.type);
            return (
              <li
                key={a.id}
                className="grid gap-2 border-b border-rule py-4 sm:grid-cols-[minmax(10rem,0.8fr)_4rem_minmax(0,1.5fr)] sm:items-start sm:gap-5"
              >
                <div className="flex min-w-0 items-center gap-2">
                  <Icon
                    className={`h-4 w-4 shrink-0 ${SEVERITY_STYLE[a.severity] ?? SEVERITY_STYLE[0]}`}
                    strokeWidth={1.5}
                    aria-hidden="true"
                  />
                  <span className="min-w-0 break-words text-sm font-medium text-ink">{a.employeeName}</span>
                </div>
                <time dateTime={a.date} className="text-sm capitalize text-muted">
                  {relativeDate(a.date)}
                </time>
                <p className="text-sm text-ink-2">{a.description}</p>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
