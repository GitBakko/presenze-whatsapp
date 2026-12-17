"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { History } from "lucide-react";
import { toast } from "sonner";
import { PageTitle } from "@/components/PageTitle";
import { StatusBadge } from "@/components/StatusBadge";
import { formatDateTimeIt } from "@/lib/date-utils";

interface AuditItem {
  id: string;
  occurredAt: string;
  entityType: "ATTENDANCE" | "LEAVE" | "WORK_TIME" | "PAYROLL";
  action: string;
  operatorId: string | null;
  operatorName: string;
  employeeId: string | null;
  employeeName: string | null;
  summary: string;
  reason: string | null;
  changedFields: string[];
}

interface Filters {
  from: string;
  to: string;
  operatorId: string;
  employeeId: string;
  action: string;
  entityType: string;
}

const EMPTY_FILTERS: Filters = { from: "", to: "", operatorId: "", employeeId: "", action: "", entityType: "" };
const ENTITY_LABELS: Record<string, string> = { ATTENDANCE: "Timbrature", LEAVE: "Ferie e permessi", WORK_TIME: "Orario effettivo", PAYROLL: "Payroll" };
const ACTION_LABELS: Record<string, string> = { CREATE: "Creazione", UPDATE: "Modifica", DELETE: "Eliminazione", APPROVE: "Approvazione", REJECT: "Rifiuto", IMPORT: "Import" };
const inputClass = "mt-1 min-h-11 w-full rounded-lg border border-outline-variant/40 bg-surface-container-lowest px-3 text-sm text-on-surface focus-visible:ring-2 focus-visible:ring-primary/40";

function actionBadge(action: string) {
  const kind = action === "DELETE" || action === "REJECT" ? "error" : action === "APPROVE" ? "success" : "neutral";
  return <StatusBadge kind={kind}>{ACTION_LABELS[action] ?? action}</StatusBadge>;
}

export default function AuditCenterPage() {
  const [draft, setDraft] = useState<Filters>(EMPTY_FILTERS);
  const [filters, setFilters] = useState<Filters>(EMPTY_FILTERS);
  const [items, setItems] = useState<AuditItem[]>([]);
  const [operators, setOperators] = useState<{ id: string; name: string }[]>([]);
  const [employees, setEmployees] = useState<{ id: string; name: string; displayName: string | null }[]>([]);
  const [page, setPage] = useState(0);
  const [hasMore, setHasMore] = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch("/api/employees")
      .then((res) => res.ok ? res.json() : [])
      .then(setEmployees)
      .catch(() => {});
  }, []);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      Object.entries(filters).forEach(([key, value]) => { if (value) params.set(key, value); });
      params.set("limit", "50");
      params.set("offset", String(page * 50));
      const res = await fetch(`/api/settings/audit?${params}`);
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error ?? "Errore caricamento audit");
        return;
      }
      setItems(data.items);
      setOperators(data.operators);
      setHasMore(data.hasMore);
    } catch {
      toast.error("Errore di rete durante il caricamento audit");
    } finally {
      setLoading(false);
    }
  }, [filters, page]);

  useEffect(() => { void load(); }, [load]);

  function applyFilters(event: React.FormEvent) {
    event.preventDefault();
    setPage(0);
    setFilters(draft);
  }

  return (
    <div className="space-y-6">
      <Link href="/settings" className="text-sm text-primary hover:text-primary-container">← Impostazioni</Link>
      <PageTitle icon={History}>Centro audit</PageTitle>
      <p className="text-sm text-on-surface-variant">
        Consulta le operazioni registrate su timbrature, ferie, orario effettivo e import payroll nel tenant attivo.
      </p>

      <form onSubmit={applyFilters} className="rounded-xl border border-outline-variant/30 bg-surface-container-lowest p-4 shadow-card sm:p-5">
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <label className="text-sm font-medium text-on-surface">Dal
            <input type="date" name="from" value={draft.from} onChange={(event) => setDraft({ ...draft, from: event.target.value })} className={inputClass} />
          </label>
          <label className="text-sm font-medium text-on-surface">Al
            <input type="date" name="to" value={draft.to} onChange={(event) => setDraft({ ...draft, to: event.target.value })} className={inputClass} />
          </label>
          <label className="text-sm font-medium text-on-surface">Operatore
            <select name="operatorId" value={draft.operatorId} onChange={(event) => setDraft({ ...draft, operatorId: event.target.value })} className={inputClass}>
              <option value="">Tutti</option>
              {operators.map((operator) => <option key={operator.id} value={operator.id}>{operator.name}</option>)}
            </select>
          </label>
          <label className="text-sm font-medium text-on-surface">Dipendente
            <select name="employeeId" value={draft.employeeId} onChange={(event) => setDraft({ ...draft, employeeId: event.target.value })} className={inputClass}>
              <option value="">Tutti</option>
              {employees.map((employee) => <option key={employee.id} value={employee.id}>{employee.displayName ?? employee.name}</option>)}
            </select>
          </label>
          <label className="text-sm font-medium text-on-surface">Azione
            <select name="action" value={draft.action} onChange={(event) => setDraft({ ...draft, action: event.target.value })} className={inputClass}>
              <option value="">Tutte</option>
              {Object.entries(ACTION_LABELS).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
            </select>
          </label>
          <label className="text-sm font-medium text-on-surface">Modulo
            <select name="entityType" value={draft.entityType} onChange={(event) => setDraft({ ...draft, entityType: event.target.value })} className={inputClass}>
              <option value="">Tutti</option>
              {Object.entries(ENTITY_LABELS).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
            </select>
          </label>
        </div>
        <div className="mt-4 flex flex-wrap gap-3">
          <button type="submit" className="min-h-11 rounded-lg bg-primary px-4 text-sm font-semibold text-on-primary hover:bg-primary-container focus-visible:ring-2 focus-visible:ring-primary/40">Applica filtri</button>
          <button type="button" onClick={() => { setDraft(EMPTY_FILTERS); setFilters(EMPTY_FILTERS); setPage(0); }} className="min-h-11 rounded-lg border border-outline-variant/40 px-4 text-sm font-medium text-on-surface hover:bg-surface-container-low focus-visible:ring-2 focus-visible:ring-primary/40">Azzera</button>
        </div>
      </form>

      <div aria-live="polite">
        {loading && <p className="text-sm text-on-surface-variant">Caricamento…</p>}
      </div>
      {!loading && items.length === 0 && <p className="rounded-lg bg-surface-container-low p-4 text-sm text-on-surface-variant">Nessun evento audit per i filtri selezionati</p>}

      <section className="space-y-3" aria-label="Eventi audit">
        {items.map((item) => (
          <article key={item.id} className="rounded-xl border border-outline-variant/30 bg-surface-container-lowest p-4 shadow-card">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="text-xs text-on-surface-variant">{ENTITY_LABELS[item.entityType]} · <time dateTime={item.occurredAt}>{formatDateTimeIt(item.occurredAt)}</time></p>
                <h2 className="mt-1 break-words text-sm font-semibold text-on-surface">{item.summary}</h2>
              </div>
              {actionBadge(item.action)}
            </div>
            <dl className="mt-3 grid gap-2 text-sm sm:grid-cols-2">
              <div><dt className="inline text-on-surface-variant">Operatore: </dt><dd className="inline text-on-surface">{item.operatorName}</dd></div>
              <div><dt className="inline text-on-surface-variant">Dipendente: </dt><dd className="inline text-on-surface">{item.employeeName ?? "Non applicabile"}</dd></div>
            </dl>
            {(item.reason || item.changedFields.length > 0) && (
              <div className="mt-3 border-t border-surface-container pt-3 text-xs text-on-surface-variant">
                {item.changedFields.length > 0 && <p>Campi: {item.changedFields.join(", ")}</p>}
                {item.reason && <p className="mt-1 whitespace-pre-wrap break-words">Motivo: {item.reason}</p>}
              </div>
            )}
          </article>
        ))}
      </section>

      {(page > 0 || hasMore) && (
        <nav className="flex items-center justify-between" aria-label="Paginazione audit">
          <button type="button" disabled={page === 0 || loading} onClick={() => setPage((value) => Math.max(0, value - 1))} className="min-h-11 rounded-lg border border-outline-variant/40 px-4 text-sm hover:bg-surface-container-low disabled:opacity-50">Precedenti</button>
          <span className="text-xs tabular-nums text-on-surface-variant">Pagina {page + 1}</span>
          <button type="button" disabled={!hasMore || loading} onClick={() => setPage((value) => value + 1)} className="min-h-11 rounded-lg border border-outline-variant/40 px-4 text-sm hover:bg-surface-container-low disabled:opacity-50">Successivi</button>
        </nav>
      )}
    </div>
  );
}
