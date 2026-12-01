"use client";

import Link from "next/link";
import type { LeaveBalanceRow } from "@/types/dashboard";
import { StatusBadge } from "@/components/StatusBadge";

function barColor(percent: number): string {
  if (percent > 85) return "bg-error";
  if (percent >= 60) return "bg-warning";
  return "bg-accent";
}

export function LeaveBalanceTable({ rows }: { rows: LeaveBalanceRow[] }) {
  if (rows.length === 0) {
    return (
      <section aria-labelledby="leave-balance-title">
        <h2 id="leave-balance-title" className="font-display text-xl font-semibold tracking-display text-ink">
          Saldi ferie & ROL
        </h2>
        <p className="mt-4 border-y border-rule py-6 text-sm text-muted">
          Nessun dato disponibile sui saldi ferie
        </p>
      </section>
    );
  }

  return (
    <section aria-labelledby="leave-balance-title">
      <div className="flex items-center justify-between gap-4">
        <h2 id="leave-balance-title" className="font-display text-xl font-semibold tracking-display text-ink">
          Saldi ferie & ROL
        </h2>
        <Link
          href="/leaves"
          className="inline-flex min-h-11 shrink-0 items-center text-sm font-medium text-accent underline-offset-4 hover:underline active:text-ink focus-visible:outline-focus"
        >
          Dettaglio bilancio
        </Link>
      </div>
      <div className="mt-3">
        <table className="w-full border-collapse text-left text-sm">
          <thead className="hidden sm:table-header-group">
            <tr className="border-b border-rule text-xs text-muted">
              <th scope="col" className="pb-3 pr-4 font-medium">Dipendente</th>
              <th scope="col" className="pb-3 pr-4 text-right font-medium">Ferie residue</th>
              <th scope="col" className="hidden pb-3 pr-4 font-medium md:table-cell" style={{ minWidth: 160 }}>
                Progresso
              </th>
              <th scope="col" className="pb-3 pr-4 text-right font-medium">ROL residue</th>
              <th scope="col" className="pb-3 text-right font-medium">
                <span className="sr-only">Stato</span>
              </th>
            </tr>
          </thead>
          <tbody className="block sm:table-row-group">
            {rows.map((r) => (
              <tr
                key={r.employeeId}
                className="grid grid-cols-[minmax(0,1fr)_auto] gap-x-4 border-b border-rule py-4 last:border-b-0 sm:table-row sm:py-0"
              >
                <td className="col-span-2 block break-words pb-3 font-medium text-ink sm:table-cell sm:py-4 sm:pr-4 sm:pb-4">
                  {r.employeeName}
                </td>
                <td className="block tabular-nums text-ink-2 sm:table-cell sm:py-4 sm:pr-4 sm:text-right">
                  <span className="mb-1 block text-xs font-normal text-muted sm:hidden">Ferie residue</span>
                  <span className="block font-medium text-ink">
                    {r.vacationRemaining}
                    <span className="ml-1 text-xs font-normal text-muted">/ {r.vacationTotal} gg</span>
                  </span>
                  <span className="mt-1 flex flex-wrap gap-x-3 text-xs sm:justify-end">
                    <span className="text-accent" title="Goduti (passato)">God {r.vacationUsedPast}</span>
                    <span className="text-ink-2" title="Richiesti umani futuri">Fut {r.vacationFutureHuman}</span>
                    {r.vacationFuturePredictor > 0 && (
                      <span className="text-warning" title="Predittore (da confermare)">
                        Pred {r.vacationFuturePredictor}
                      </span>
                    )}
                  </span>
                </td>
                <td className="hidden py-4 pr-4 md:table-cell">
                  <div className="flex items-center gap-3">
                    <div className="h-1.5 flex-1 bg-paper-3">
                      <div
                        className={`h-full transition-colors ${barColor(r.vacationPercent)}`}
                        style={{ width: `${Math.min(100, Math.max(0, r.vacationPercent))}%` }}
                      />
                    </div>
                    <span className="w-10 text-right text-xs tabular-nums text-ink-2">
                      {Math.round(r.vacationPercent)}%
                    </span>
                  </div>
                </td>
                <td className="block text-right tabular-nums text-ink-2 sm:table-cell sm:py-4 sm:pr-4">
                  <span className="mb-1 block text-xs font-normal text-muted sm:hidden">ROL residue</span>
                  {r.rolRemaining} h
                </td>
                <td className="col-span-2 block pt-3 sm:table-cell sm:py-4 sm:pt-4 sm:text-right">
                  {r.alert && <StatusBadge kind="error" className="text-xs">Scadenza</StatusBadge>}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
