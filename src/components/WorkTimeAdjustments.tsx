"use client";

import { useCallback, useEffect, useState } from "react";
import { Pencil, Plus } from "lucide-react";
import { toast } from "sonner";
import { formatDateIsoIt } from "@/lib/date-utils";
import { StatusBadge } from "./StatusBadge";

interface AdjustmentAudit {
  id: string;
  action: string;
  oldValue: string | null;
  newValue: string | null;
  reason: string | null;
  editedAt: string;
}

interface Adjustment {
  id: string;
  startDate: string;
  endDate: string;
  reductionPercent: number;
  notes: string | null;
  version: number;
  audits: AdjustmentAudit[];
}

const emptyForm = { startDate: "", endDate: "", reductionPercent: "50", notes: "", reason: "" };

export function WorkTimeAdjustments({ employeeId }: { employeeId: string }) {
  const [adjustments, setAdjustments] = useState<Adjustment[]>([]);
  const [form, setForm] = useState(emptyForm);
  const [editing, setEditing] = useState<Adjustment | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    try {
      const response = await fetch(`/api/employees/${employeeId}/work-time-adjustments`);
      if (!response.ok) throw new Error("Impossibile caricare i periodi");
      setAdjustments(await response.json());
      setError("");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Impossibile caricare i periodi");
    } finally {
      setLoading(false);
    }
  }, [employeeId]);

  useEffect(() => { void load(); }, [load]);

  const update = (field: keyof typeof emptyForm, value: string) => {
    setForm((current) => ({ ...current, [field]: value }));
  };

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      const response = await fetch(
        editing ? `/api/work-time-adjustments/${editing.id}` : `/api/employees/${employeeId}/work-time-adjustments`,
        {
          method: editing ? "PUT" : "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            startDate: form.startDate,
            endDate: form.endDate,
            reductionPercent: Number(form.reductionPercent),
            notes: form.notes || null,
            ...(editing ? { version: editing.version, reason: form.reason || null } : {}),
          }),
        },
      );
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.error || "Salvataggio non riuscito");
      toast.success(editing ? "Periodo aggiornato" : "Periodo aggiunto");
      setEditing(null);
      setForm(emptyForm);
      await load();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Salvataggio non riuscito");
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="border-t border-surface-container pt-4" aria-labelledby="work-time-adjustments-title">
      <h3 id="work-time-adjustments-title" className="text-xs font-semibold tracking-wide text-on-surface-variant">
        Cassa integrazione e riduzioni orario
      </h3>
      <p className="mt-1 text-xs text-on-surface-variant">
        Ferie, maturazione e permessi speciali seguono la percentuale. Le ore ROL richieste restano effettive e non possono superare l’orario ridotto.
      </p>

      <div className="mt-3" aria-live="polite">
        {loading ? (
          <p className="text-sm text-on-surface-variant">Caricamento periodi…</p>
        ) : adjustments.length === 0 ? (
          <p className="text-sm text-on-surface-variant">Nessun periodo di riduzione configurato</p>
        ) : (
          <ul className="space-y-2">
            {adjustments.map((adjustment) => (
              <li key={adjustment.id} className="rounded-lg border border-outline-variant/30 p-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="min-w-0">
                    <p className="text-sm text-on-surface">
                      {formatDateIsoIt(adjustment.startDate)} – {formatDateIsoIt(adjustment.endDate)}
                    </p>
                    {adjustment.notes && <p className="mt-1 break-words text-xs text-on-surface-variant">{adjustment.notes}</p>}
                  </div>
                  <div className="flex items-center gap-2">
                    <StatusBadge kind={adjustment.reductionPercent === 100 ? "error" : "warning"}>
                      −{adjustment.reductionPercent}%
                    </StatusBadge>
                    <button
                      type="button"
                      aria-label={`Modifica riduzione dal ${formatDateIsoIt(adjustment.startDate)}`}
                      onClick={() => {
                        setEditing(adjustment);
                        setForm({
                          startDate: adjustment.startDate,
                          endDate: adjustment.endDate,
                          reductionPercent: String(adjustment.reductionPercent),
                          notes: adjustment.notes ?? "",
                          reason: "",
                        });
                        setError("");
                      }}
                      className="inline-flex min-h-11 items-center gap-2 rounded-lg px-3 text-sm text-primary transition-colors hover:bg-surface-container-low focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40"
                    >
                      <Pencil className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" />
                      Modifica
                    </button>
                  </div>
                </div>
                {adjustment.audits.length > 0 && (
                  <details className="mt-2 text-xs text-on-surface-variant">
                    <summary className="min-h-11 cursor-pointer py-3">Storico modifiche ({adjustment.audits.length})</summary>
                    <ul className="space-y-1 border-t border-surface-container pt-2">
                      {adjustment.audits.map((audit) => (
                        <li key={audit.id}>
                          {audit.action === "CREATE" ? "Creazione" : "Rettifica"} del {new Intl.DateTimeFormat("it-IT", { dateStyle: "short", timeStyle: "short" }).format(new Date(audit.editedAt))}
                          {audit.reason ? ` — ${audit.reason}` : ""}
                        </li>
                      ))}
                    </ul>
                  </details>
                )}
              </li>
            ))}
          </ul>
        )}
      </div>

      <form onSubmit={submit} className="mt-4 space-y-3 rounded-lg bg-surface-container-low p-3">
        <h4 className="text-sm font-medium text-on-surface">{editing ? "Rettifica periodo" : "Nuovo periodo"}</h4>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div>
            <label htmlFor="adjustment-start" className="mb-1 block text-xs font-medium text-on-surface-variant">Data inizio</label>
            <input id="adjustment-start" name="startDate" type="date" autoComplete="off" required value={form.startDate} onChange={(event) => update("startDate", event.target.value)} className="min-h-11 w-full rounded-lg border border-outline-variant/30 bg-surface-container-lowest px-3 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40" />
          </div>
          <div>
            <label htmlFor="adjustment-end" className="mb-1 block text-xs font-medium text-on-surface-variant">Data fine</label>
            <input id="adjustment-end" name="endDate" type="date" autoComplete="off" required value={form.endDate} onChange={(event) => update("endDate", event.target.value)} className="min-h-11 w-full rounded-lg border border-outline-variant/30 bg-surface-container-lowest px-3 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40" />
          </div>
        </div>
        <div>
          <label htmlFor="adjustment-percent" className="mb-1 block text-xs font-medium text-on-surface-variant">Riduzione percentuale</label>
          <div className="flex items-center gap-2">
            <input id="adjustment-percent" name="reductionPercent" type="number" inputMode="decimal" autoComplete="off" required min="1" max="100" step="0.01" value={form.reductionPercent} onChange={(event) => update("reductionPercent", event.target.value)} className="min-h-11 w-28 rounded-lg border border-outline-variant/30 bg-surface-container-lowest px-3 text-sm tabular-nums focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40" />
            <span className="text-sm text-on-surface-variant">% sull’orario contrattuale</span>
          </div>
        </div>
        <div>
          <label htmlFor="adjustment-notes" className="mb-1 block text-xs font-medium text-on-surface-variant">Note</label>
          <textarea id="adjustment-notes" name="notes" autoComplete="off" rows={2} maxLength={2000} value={form.notes} onChange={(event) => update("notes", event.target.value)} className="w-full rounded-lg border border-outline-variant/30 bg-surface-container-lowest px-3 py-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40" />
        </div>
        {editing && (
          <div>
            <label htmlFor="adjustment-reason" className="mb-1 block text-xs font-medium text-on-surface-variant">Motivo rettifica</label>
            <input id="adjustment-reason" name="reason" type="text" autoComplete="off" maxLength={2000} value={form.reason} onChange={(event) => update("reason", event.target.value)} className="min-h-11 w-full rounded-lg border border-outline-variant/30 bg-surface-container-lowest px-3 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40" />
          </div>
        )}
        {error && <p role="alert" className="text-sm text-error">{error}</p>}
        <div className="flex flex-wrap gap-2">
          <button type="submit" disabled={busy} className="inline-flex min-h-11 items-center gap-2 rounded-lg bg-primary px-4 text-sm font-medium text-on-primary transition-colors hover:bg-primary-container focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40 disabled:opacity-50">
            <Plus className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" />
            {busy ? "Salvataggio…" : editing ? "Salva rettifica" : "Aggiungi periodo"}
          </button>
          {editing && (
            <button type="button" onClick={() => { setEditing(null); setForm(emptyForm); setError(""); }} className="min-h-11 rounded-lg px-4 text-sm text-on-surface-variant transition-colors hover:bg-surface-container-high focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40">
              Annulla rettifica
            </button>
          )}
        </div>
      </form>
    </section>
  );
}
