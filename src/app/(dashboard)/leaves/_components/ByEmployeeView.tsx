"use client";

import { useState, useMemo } from "react";
import Link from "next/link";
import { RefreshCw, Search } from "lucide-react";
import type { ByEmployeeCard, ByEmployeeRequest } from "./types";
import { TYPE_COLORS, STATUS_COLORS, STATUS_LABELS, SOURCE_LABELS } from "./types";
import { BalanceMini } from "./BalanceCard";

export function ByEmployeeView({
  loading,
  cards,
  onRefresh,
}: {
  loading: boolean;
  cards: ByEmployeeCard[];
  onRefresh: () => void;
}) {
  const [query, setQuery] = useState("");

  const filtered = useMemo(
    () => cards.filter((c) =>
      !query.trim() ||
      c.displayName.toLowerCase().includes(query.toLowerCase().trim())
    ),
    [cards, query]
  );

  if (loading) {
    return (
      <div className="flex h-64 items-center justify-center border-y border-outline-variant/50 text-sm text-on-surface-variant" role="status">
        Caricamento…
      </div>
    );
  }

  return (
    <section aria-labelledby="employee-register-title" className="space-y-6">
      <h2 id="employee-register-title" className="sr-only">Registro per dipendente</h2>
      <div className="flex flex-col gap-3 border-b border-outline-variant/50 pb-5 sm:flex-row sm:items-end">
        <label className="flex min-w-0 flex-1 flex-col gap-1.5 text-sm font-medium text-on-surface-variant">
          Dipendente
          <span className="relative block">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-on-surface-variant" strokeWidth={1.5} aria-hidden="true" />
            <input
              type="text"
              name="employee-register-filter"
              autoComplete="off"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Filtra per nome dipendente…"
              className="min-h-11 w-full rounded-lg border border-outline-variant/60 bg-surface-container-lowest py-2 pl-9 pr-3 text-base text-on-surface transition-colors focus:border-primary sm:text-sm"
            />
          </span>
        </label>
        <button
          type="button"
          onClick={onRefresh}
          className="inline-flex min-h-11 shrink-0 items-center justify-center gap-2 rounded-lg border border-outline-variant/60 px-4 text-sm font-medium text-on-surface transition-colors hover:bg-surface-container-low active:bg-surface-container"
        >
          <RefreshCw className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" />
          Aggiorna
        </button>
      </div>

      {filtered.length === 0 ? (
        <div className="border-y border-dashed border-outline-variant/60 px-4 py-12 text-center text-sm text-on-surface-variant">
          {query ? "Nessun dipendente corrisponde al filtro." : "Nessun dipendente."}
        </div>
      ) : (
        <div className="space-y-10">
          {filtered.map((card) => (
            <ByEmployeeCardView key={card.id} card={card} />
          ))}
        </div>
      )}
    </section>
  );
}

function ByEmployeeCardView({ card }: { card: ByEmployeeCard }) {
  const initials = card.displayName
    .split(" ")
    .map((w) => w[0])
    .join("")
    .toUpperCase()
    .slice(0, 2);

  const counts = {
    APPROVED: card.requests.filter((r) => r.status === "APPROVED").length,
    PENDING: card.requests.filter((r) => r.status === "PENDING").length,
    REJECTED: card.requests.filter((r) => r.status === "REJECTED").length,
  };

  const formatPeriod = (r: ByEmployeeRequest) =>
    r.startDate === r.endDate ? r.startDate : `dal ${r.startDate} al ${r.endDate}`;

  return (
    <section aria-labelledby={`employee-register-${card.id}`} className="border-y border-outline-variant/60 bg-surface-container-lowest">
      <div className="flex flex-col gap-3 border-b border-outline-variant/40 px-1 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-4">
        <div className="flex min-w-0 items-center gap-3">
          {card.avatarUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={card.avatarUrl}
              alt=""
              width={40}
              height={40}
              className="h-10 w-10 shrink-0 rounded-full object-cover"
            />
          ) : (
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-primary/10 text-sm font-semibold text-primary" aria-hidden="true">
              {initials}
            </div>
          )}
          <div className="min-w-0">
            <h3 className="font-display text-lg font-semibold text-on-surface">
              <Link
                id={`employee-register-${card.id}`}
                href={`/employees/${card.id}/edit`}
                className="inline-flex min-h-11 max-w-full items-center transition-colors hover:text-primary hover:underline"
              >
                <span className="truncate">{card.displayName}</span>
              </Link>
            </h3>
            {card.balance && (
              <div className="text-xs tabular-nums text-on-surface-variant">
                {card.balance.contractType === "FULL_TIME" ? "Full-time" : "Part-time"}, {card.balance.weeklyHours} h/sett
              </div>
            )}
          </div>
        </div>

        <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs font-medium">
          {counts.APPROVED > 0 && <span className="text-success">{counts.APPROVED} approvate</span>}
          {counts.PENDING > 0 && <span className="text-warning">{counts.PENDING} in attesa</span>}
          {counts.REJECTED > 0 && <span className="text-error">{counts.REJECTED} rifiutate</span>}
        </div>
      </div>

      {card.balance ? (
        <div className="grid grid-cols-2 gap-x-4 border-b border-outline-variant/40 px-1 pb-3 sm:grid-cols-4 sm:px-4">
          <BalanceMini
            label="Ferie residue"
            value={`${card.balance.vacationRemaining} gg`}
            sub={`God ${card.balance.vacationUsedPast ?? card.balance.vacationUsed}, fut ${card.balance.vacationFutureHuman ?? 0}${(card.balance.vacationFuturePredictor ?? 0) > 0 ? `, pred ${card.balance.vacationFuturePredictor}` : ""}`}
            adjust={card.balance.vacationAccrualAdjust}
            negative={card.balance.vacationRemaining < 0}
            color="blue"
          />
          <BalanceMini
            label="ROL residui"
            value={`${card.balance.rolRemaining} h`}
            sub={`God ${card.balance.rolUsedPast ?? card.balance.rolUsed}, fut ${card.balance.rolFutureHuman ?? 0}${(card.balance.rolFuturePredictor ?? 0) > 0 ? `, pred ${card.balance.rolFuturePredictor}` : ""}`}
            adjust={card.balance.rolAccrualAdjust}
            negative={card.balance.rolRemaining < 0}
            color="amber"
          />
          <BalanceMini
            label="Malattia"
            value={`${card.balance.sickDays} gg`}
            sub="Senza limite"
            color="red"
          />
          <BalanceMini
            label="Richieste anno"
            value={`${card.requests.length}`}
            sub="Totali"
            color="teal"
          />
        </div>
      ) : (
        <div className="border-b border-outline-variant/40 px-1 py-4 text-sm text-on-surface-variant sm:px-4">
          Saldo non calcolabile (manca lo schedule del dipendente).
        </div>
      )}

      {card.requests.length === 0 ? (
        <div className="px-1 py-6 text-center text-sm text-on-surface-variant sm:px-4">
          Nessuna richiesta per quest&apos;anno.
        </div>
      ) : (
        <>
          <div className="hidden overflow-x-auto lg:block">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-outline-variant/40">
                  <th scope="col" className="whitespace-nowrap px-4 py-3 text-xs font-medium text-on-surface-variant">Tipo</th>
                  <th scope="col" className="whitespace-nowrap px-4 py-3 text-xs font-medium text-on-surface-variant">Periodo</th>
                  <th scope="col" className="whitespace-nowrap px-4 py-3 text-right text-xs font-medium text-on-surface-variant">Ore</th>
                  <th scope="col" className="whitespace-nowrap px-4 py-3 text-xs font-medium text-on-surface-variant">Stato</th>
                  <th scope="col" className="whitespace-nowrap px-4 py-3 text-xs font-medium text-on-surface-variant">Origine</th>
                  <th scope="col" className="whitespace-nowrap px-4 py-3 text-xs font-medium text-on-surface-variant">Note</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-surface-container-low">
                {card.requests.map((r) => (
                  <tr key={r.id} className="transition-colors hover:bg-surface-container-low/40">
                    <td className="px-4 py-3">
                      <span className={`inline-block rounded-sm px-2 py-1 text-xs font-medium ${TYPE_COLORS[r.type] ?? "bg-surface-container-low text-on-surface"}`}>
                        {r.typeLabel}
                      </span>
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-xs tabular-nums text-on-surface-variant">{formatPeriod(r)}</td>
                    <td className="px-4 py-3 text-right text-xs tabular-nums text-on-surface-variant">{r.hours ? `${r.hours} h` : "N/A"}</td>
                    <td className="px-4 py-3">
                      <span className={`inline-block rounded-sm px-2 py-1 text-xs font-medium ${STATUS_COLORS[r.status] ?? ""}`}>
                        {STATUS_LABELS[r.status] ?? r.status}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-xs text-on-surface-variant">
                      {SOURCE_LABELS[r.source] ?? r.source}
                      {r.source === "PREDICTOR" && (
                        <span className="mt-1 block">{r.confirmedAt ? "Confermato" : "Da confermare"}</span>
                      )}
                    </td>
                    <td className="max-w-xs truncate px-4 py-3 text-xs text-on-surface-variant" title={r.notes ?? ""}>
                      {r.notes ?? "N/A"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="divide-y divide-surface-container-low lg:hidden">
            {card.requests.map((r) => (
              <article key={`mobile-${r.id}`} className="px-1 py-4 sm:px-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className={`inline-block rounded-sm px-2 py-1 text-xs font-medium ${TYPE_COLORS[r.type] ?? "bg-surface-container-low text-on-surface"}`}>{r.typeLabel}</span>
                  <span className={`inline-block rounded-sm px-2 py-1 text-xs font-medium ${STATUS_COLORS[r.status] ?? ""}`}>{STATUS_LABELS[r.status] ?? r.status}</span>
                </div>
                <dl className="mt-3 grid grid-cols-2 gap-3 text-sm">
                  <div className="col-span-2">
                    <dt className="text-xs text-on-surface-variant">Periodo</dt>
                    <dd className="mt-1 tabular-nums text-on-surface">{formatPeriod(r)}</dd>
                  </div>
                  <div>
                    <dt className="text-xs text-on-surface-variant">Ore</dt>
                    <dd className="mt-1 tabular-nums text-on-surface">{r.hours ? `${r.hours} h` : "N/A"}</dd>
                  </div>
                  <div>
                    <dt className="text-xs text-on-surface-variant">Origine</dt>
                    <dd className="mt-1 text-on-surface">{SOURCE_LABELS[r.source] ?? r.source}</dd>
                  </div>
                  {r.source === "PREDICTOR" && (
                    <div className="col-span-2 text-xs text-on-surface-variant">{r.confirmedAt ? "Predittore confermato" : "Predittore da confermare"}</div>
                  )}
                  {r.notes && (
                    <div className="col-span-2">
                      <dt className="text-xs text-on-surface-variant">Note</dt>
                      <dd className="mt-1 whitespace-pre-wrap break-words text-on-surface">{r.notes}</dd>
                    </div>
                  )}
                </dl>
              </article>
            ))}
          </div>
        </>
      )}
    </section>
  );
}
