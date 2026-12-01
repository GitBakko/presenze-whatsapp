"use client";

import { useMemo, useState } from "react";
import { CalendarX2, CheckCircle, XCircle, Trash2, Pencil, Search, X, CheckCheck } from "lucide-react";
import type { LeaveRequest } from "./types";
import { TYPE_COLORS, STATUS_COLORS, STATUS_LABELS, SOURCE_LABELS, SOURCE_BADGE, LEAVE_TYPE_OPTIONS } from "./types";

const fieldClass = "min-h-11 w-full rounded-lg border border-outline-variant/60 bg-surface-container-lowest px-3 text-base text-on-surface transition-colors focus:border-primary sm:text-sm";
const iconAction = "inline-flex min-h-11 min-w-11 items-center justify-center rounded-lg transition-colors active:bg-surface-container";

function RequestActions({
  request: r,
  onApprove,
  onReject,
  onDelete,
  onEdit,
  onConfirm,
}: {
  request: LeaveRequest;
  onApprove: (id: string) => void;
  onReject: (id: string) => void;
  onDelete: (request: LeaveRequest) => void;
  onEdit: (request: LeaveRequest) => void;
  onConfirm?: (id: string) => void;
}) {
  return (
    <div className="flex flex-wrap items-center justify-end gap-1">
      {r.status === "PENDING" && (
        <>
          <button type="button" onClick={() => onApprove(r.id)} aria-label="Approva" className={`${iconAction} text-success hover:bg-success-container/50`} title="Approva">
            <CheckCircle className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" />
          </button>
          <button type="button" onClick={() => onReject(r.id)} aria-label="Rifiuta" className={`${iconAction} text-error hover:bg-error-container/50`} title="Rifiuta">
            <XCircle className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" />
          </button>
        </>
      )}
      {onConfirm && r.source === "PREDICTOR" && !r.confirmedAt && (
        <button type="button" onClick={() => onConfirm(r.id)} aria-label="Conferma giorno predittore" className={`${iconAction} text-success hover:bg-success-container/50`} title="Conferma giorno predittore">
          <CheckCheck className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" />
        </button>
      )}
      {(r.status === "APPROVED" || r.status === "PENDING") && (
        <button type="button" onClick={() => onEdit(r)} aria-label="Modifica" className={`${iconAction} text-on-surface-variant hover:bg-surface-container-low hover:text-primary`} title="Modifica">
          <Pencil className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" />
        </button>
      )}
      <button type="button" onClick={() => onDelete(r)} aria-label="Elimina" className={`${iconAction} text-on-surface-variant hover:bg-error-container/40 hover:text-error`} title="Elimina">
        <Trash2 className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" />
      </button>
    </div>
  );
}

export function RequestsList({
  requests,
  status,
  onRetry,
  statusFilter,
  onStatusFilter,
  onApprove,
  onReject,
  onDelete,
  onEdit,
  onConfirm,
  onSelectEmployee,
  isAdmin = true,
}: {
  requests: LeaveRequest[];
  status: "loading" | "ready" | "error";
  onRetry: () => void;
  statusFilter: string;
  onStatusFilter: (s: string) => void;
  onApprove: (id: string) => void;
  onReject: (id: string) => void;
  onDelete: (r: LeaveRequest) => void;
  onEdit: (r: LeaveRequest) => void;
  onConfirm?: (id: string) => void;
  onSelectEmployee: (id: string) => void;
  isAdmin?: boolean;
}) {
  const [typeFilter, setTypeFilter] = useState<string>("ALL");
  const [employeeQuery, setEmployeeQuery] = useState("");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");

  const filtered = useMemo(() => {
    const q = employeeQuery.trim().toLowerCase();
    return requests.filter((r) => {
      if (typeFilter !== "ALL" && r.type !== typeFilter) return false;
      if (q && !r.employeeName.toLowerCase().includes(q)) return false;
      if (dateFrom && r.endDate < dateFrom) return false;
      if (dateTo && r.startDate > dateTo) return false;
      return true;
    });
  }, [requests, typeFilter, employeeQuery, dateFrom, dateTo]);

  const hasExtraFilters = typeFilter !== "ALL" || employeeQuery !== "" || dateFrom !== "" || dateTo !== "";
  function resetFilters() {
    setTypeFilter("ALL");
    setEmployeeQuery("");
    setDateFrom("");
    setDateTo("");
  }

  const formatPeriod = (request: LeaveRequest) =>
    request.startDate === request.endDate
      ? request.startDate
      : `dal ${request.startDate} al ${request.endDate}`;

  return (
    <section aria-labelledby="requests-register-title" className="space-y-5">
      <h2 id="requests-register-title" className="sr-only">Registro richieste</h2>

      <div role="group" aria-label="Filtra per stato" className="flex overflow-x-auto border-b border-outline-variant/50">
        {["ALL", "PENDING", "APPROVED", "REJECTED"].map((s) => (
          <button
            key={s}
            type="button"
            aria-pressed={statusFilter === s}
            onClick={() => onStatusFilter(s)}
            className={`min-h-11 shrink-0 whitespace-nowrap border-b-2 px-4 text-sm font-medium transition-colors ${statusFilter === s ? "border-primary text-primary" : "border-transparent text-on-surface-variant hover:text-on-surface active:text-primary"}`}
          >
            {s === "ALL" ? "Tutte" : STATUS_LABELS[s]}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-1 gap-3 border-b border-outline-variant/50 pb-5 sm:grid-cols-2 xl:grid-cols-5">
        <label className="flex flex-col gap-1.5 text-sm font-medium text-on-surface-variant">
          Tipo
          <select
            name="leave-type-filter"
            autoComplete="off"
            value={typeFilter}
            onChange={(e) => setTypeFilter(e.target.value)}
            className={fieldClass}
          >
            <option value="ALL">Tutti i tipi</option>
            {LEAVE_TYPE_OPTIONS.map((o) => (
              <option key={o.value} value={o.value}>{o.label}</option>
            ))}
          </select>
        </label>

        <label className="flex flex-col gap-1.5 text-sm font-medium text-on-surface-variant sm:col-span-1 xl:col-span-2">
          Dipendente
          <span className="relative block">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-on-surface-variant" strokeWidth={1.5} aria-hidden="true" />
            <input
              type="text"
              name="employee-filter"
              autoComplete="off"
              value={employeeQuery}
              onChange={(e) => setEmployeeQuery(e.target.value)}
              placeholder="Cerca per nome…"
              className={`${fieldClass} pl-9 placeholder:text-on-surface-variant`}
            />
          </span>
        </label>

        <label className="flex flex-col gap-1.5 text-sm font-medium text-on-surface-variant">
          Da
          <input
            type="date"
            name="date-from-filter"
            autoComplete="off"
            value={dateFrom}
            onChange={(e) => setDateFrom(e.target.value)}
            className={fieldClass}
          />
        </label>

        <label className="flex flex-col gap-1.5 text-sm font-medium text-on-surface-variant">
          A
          <input
            type="date"
            name="date-to-filter"
            autoComplete="off"
            value={dateTo}
            onChange={(e) => setDateTo(e.target.value)}
            className={fieldClass}
          />
        </label>

        {hasExtraFilters && (
          <button
            type="button"
            onClick={resetFilters}
            className="inline-flex min-h-11 items-center justify-center gap-2 rounded-lg border border-outline-variant/60 px-4 text-sm font-medium text-on-surface-variant transition-colors hover:bg-surface-container-low hover:text-on-surface active:bg-surface-container sm:col-span-2 xl:col-span-5 xl:justify-self-end"
          >
            <X className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" />
            Azzera filtri ({filtered.length} di {requests.length})
          </button>
        )}
      </div>

      {status !== "ready" ? (
        <div role={status === "error" ? "alert" : "status"} className="flex flex-col items-center justify-center gap-4 border-y border-outline-variant/50 px-4 py-16 text-center">
          <p className="text-sm text-on-surface-variant">
            {status === "loading" ? "Caricamento richieste…" : "Le richieste non sono state caricate. Riprova la richiesta."}
          </p>
          {status === "error" && (
            <button type="button" onClick={onRetry} className="inline-flex min-h-11 items-center rounded-lg border border-outline-variant/60 px-4 text-sm font-medium text-on-surface hover:bg-surface-container-low">Riprova</button>
          )}
        </div>
      ) : filtered.length === 0 ? (
        <div className="flex flex-col items-center justify-center border-y border-outline-variant/50 px-4 py-16 text-center">
          <CalendarX2 className="mb-4 h-8 w-8 text-on-surface-variant" strokeWidth={1.5} aria-hidden="true" />
          <p className="text-sm text-on-surface-variant">Nessuna richiesta trovata</p>
        </div>
      ) : (
        <>
          <div className="hidden overflow-x-auto border-y border-outline-variant/60 xl:block">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-outline-variant/50">
                  <th scope="col" className="whitespace-nowrap px-4 py-3 text-xs font-medium text-on-surface-variant">Dipendente</th>
                  <th scope="col" className="whitespace-nowrap px-4 py-3 text-xs font-medium text-on-surface-variant">Tipo</th>
                  <th scope="col" className="whitespace-nowrap px-4 py-3 text-xs font-medium text-on-surface-variant">Periodo</th>
                  <th scope="col" className="whitespace-nowrap px-4 py-3 text-right text-xs font-medium text-on-surface-variant">Ore</th>
                  <th scope="col" className="whitespace-nowrap px-4 py-3 text-xs font-medium text-on-surface-variant">Stato</th>
                  <th scope="col" className="whitespace-nowrap px-4 py-3 text-xs font-medium text-on-surface-variant">Fonte</th>
                  {isAdmin && <th scope="col" className="whitespace-nowrap px-4 py-3 text-right text-xs font-medium text-on-surface-variant">Azioni</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-surface-container-low">
                {filtered.map((r) => (
                  <tr key={r.id} className="transition-colors hover:bg-surface-container-low/40">
                    <td className="max-w-48 px-4 py-2">
                      <button type="button" onClick={() => onSelectEmployee(r.employeeId)} className="inline-flex min-h-11 max-w-full items-center text-left font-medium text-primary hover:underline">
                        <span className="truncate">{r.employeeName}</span>
                      </button>
                    </td>
                    <td className="px-4 py-2">
                      <span className={`inline-block rounded-sm px-2 py-1 text-xs font-medium ${TYPE_COLORS[r.type] ?? "bg-surface-container-low text-on-surface"}`}>
                        {r.typeLabel}
                      </span>
                    </td>
                    <td className="whitespace-nowrap px-4 py-2 text-xs tabular-nums text-on-surface-variant">{formatPeriod(r)}</td>
                    <td className="px-4 py-2 text-right text-xs tabular-nums text-on-surface-variant">{r.hours ? `${r.hours} h` : "N/A"}</td>
                    <td className="px-4 py-2">
                      <span className={`inline-block rounded-sm px-2 py-1 text-xs font-medium ${STATUS_COLORS[r.status] ?? ""}`}>
                        {STATUS_LABELS[r.status] ?? r.status}
                      </span>
                    </td>
                    <td className="px-4 py-2 text-xs">
                      <span className={`inline-block rounded-sm px-2 py-1 font-medium ${SOURCE_BADGE[r.source] ?? SOURCE_BADGE.MANAGER}`}>
                        {SOURCE_LABELS[r.source] ?? r.source}
                      </span>
                      {r.source === "PREDICTOR" && (
                        <span className="mt-1 block text-on-surface-variant">
                          {r.confirmedAt ? "Confermato" : "Da confermare"}
                        </span>
                      )}
                    </td>
                    {isAdmin && (
                      <td className="px-4 py-2">
                        <RequestActions request={r} onApprove={onApprove} onReject={onReject} onDelete={onDelete} onEdit={onEdit} onConfirm={onConfirm} />
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="border-t border-outline-variant/60 xl:hidden">
            {filtered.map((r) => (
              <article key={`mobile-${r.id}`} className="border-b border-outline-variant/50 py-4">
                <div className="flex items-start justify-between gap-3">
                  <button type="button" onClick={() => onSelectEmployee(r.employeeId)} className="inline-flex min-h-11 min-w-0 items-center text-left font-medium text-primary hover:underline">
                    <span className="break-words">{r.employeeName}</span>
                  </button>
                  <span className={`mt-2 shrink-0 rounded-sm px-2 py-1 text-xs font-medium ${STATUS_COLORS[r.status] ?? ""}`}>
                    {STATUS_LABELS[r.status] ?? r.status}
                  </span>
                </div>
                <dl className="grid grid-cols-2 gap-x-4 gap-y-3 py-3 text-sm">
                  <div>
                    <dt className="text-xs text-on-surface-variant">Tipo</dt>
                    <dd className="mt-1"><span className={`inline-block rounded-sm px-2 py-1 text-xs font-medium ${TYPE_COLORS[r.type] ?? "bg-surface-container-low text-on-surface"}`}>{r.typeLabel}</span></dd>
                  </div>
                  <div>
                    <dt className="text-xs text-on-surface-variant">Ore</dt>
                    <dd className="mt-1 tabular-nums text-on-surface">{r.hours ? `${r.hours} h` : "N/A"}</dd>
                  </div>
                  <div className="col-span-2">
                    <dt className="text-xs text-on-surface-variant">Periodo</dt>
                    <dd className="mt-1 tabular-nums text-on-surface">{formatPeriod(r)}</dd>
                  </div>
                  <div className="col-span-2">
                    <dt className="text-xs text-on-surface-variant">Fonte</dt>
                    <dd className="mt-1 text-on-surface">
                      {SOURCE_LABELS[r.source] ?? r.source}
                      {r.source === "PREDICTOR" && <span className="block text-xs text-on-surface-variant">{r.confirmedAt ? "Confermato" : "Da confermare"}</span>}
                    </dd>
                  </div>
                </dl>
                {isAdmin && (
                  <div className="border-t border-surface-container-low pt-2">
                    <RequestActions request={r} onApprove={onApprove} onReject={onReject} onDelete={onDelete} onEdit={onEdit} onConfirm={onConfirm} />
                  </div>
                )}
              </article>
            ))}
          </div>
        </>
      )}
    </section>
  );
}
