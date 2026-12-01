"use client";

import { useCallback, useEffect, useState } from "react";
import { Pencil, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { formatDateIsoIt } from "@/lib/date-utils";
import { StatusBadge } from "./StatusBadge";
import { useConfirmWithPrompt } from "./ConfirmProvider";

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
  deletedAt: string | null;
  deletionReason: string | null;
  audits: AdjustmentAudit[];
}

const emptyForm = { startDate: "", endDate: "", reductionPercent: "50", notes: "", reason: "" };

const inputClass = "mt-2 min-h-11 w-full rounded-sm border border-outline bg-surface-container-lowest px-3 text-base text-on-surface outline-2 outline-transparent outline-offset-[-3px] placeholder:text-on-surface-variant/70 hover:bg-surface-container-low focus-visible:outline-focus disabled:cursor-not-allowed disabled:opacity-50 sm:text-sm";
const labelClass = "block text-sm font-medium text-on-surface-variant";
const secondaryButtonClass = "inline-flex min-h-11 items-center justify-center gap-2 whitespace-nowrap rounded-sm border border-outline-variant bg-surface-container-lowest px-4 text-sm font-medium text-on-surface transition-colors hover:bg-surface-container-low focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus active:bg-surface-container disabled:cursor-not-allowed disabled:opacity-50";

export function WorkTimeAdjustments({ employeeId }: { employeeId: string }) {
  const [adjustments, setAdjustments] = useState<Adjustment[]>([]);
  const [form, setForm] = useState(emptyForm);
  const [editing, setEditing] = useState<Adjustment | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [showDeleted, setShowDeleted] = useState(false);
  const confirmWithPrompt = useConfirmWithPrompt();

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

  const deleteAdjustment = async (adjustment: Adjustment) => {
    const { confirmed, value } = await confirmWithPrompt({
      title: "Annulla periodo di riduzione",
      message: "Il periodo non influenzerà più i calcoli. Lo storico rimarrà disponibile.",
      confirmLabel: "Annulla periodo",
      promptLabel: "Motivo annullamento (opzionale)",
      promptMultiline: true,
      danger: true,
    });
    if (!confirmed) return;

    setBusy(true);
    setError("");
    try {
      const response = await fetch(`/api/work-time-adjustments/${adjustment.id}`, {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ version: adjustment.version, reason: value || null }),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.error || "Annullamento non riuscito");
      toast.success("Periodo annullato");
      if (editing?.id === adjustment.id) {
        setEditing(null);
        setForm(emptyForm);
      }
      await load();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Annullamento non riuscito");
    } finally {
      setBusy(false);
    }
  };

  const visibleAdjustments = adjustments.filter((adjustment) => showDeleted || !adjustment.deletedAt);

  return (
    <section className="border-t border-outline-variant/60 pt-6" aria-labelledby="work-time-adjustments-title">
      <div className="mb-5">
        <h2 id="work-time-adjustments-title" className="font-display text-lg font-semibold text-on-surface">Cassa integrazione e riduzioni orario</h2>
        <p className="mt-2 max-w-3xl text-sm text-on-surface-variant">
          Ferie, maturazione e permessi speciali seguono la percentuale. Le ore ROL richieste restano effettive e non possono superare l’orario ridotto.
        </p>
      </div>

      {adjustments.some((adjustment) => adjustment.deletedAt) && (
        <button type="button" onClick={() => setShowDeleted((current) => !current)} className={`${secondaryButtonClass} mb-4`} aria-pressed={showDeleted}>
          {showDeleted ? "Nascondi periodi annullati" : "Mostra periodi annullati"}
        </button>
      )}

      <div aria-live="polite">
        {loading ? (
          <p className="border-y border-outline-variant/60 py-4 text-sm text-on-surface-variant" role="status">Caricamento periodi…</p>
        ) : visibleAdjustments.length === 0 ? (
          <p className="border-y border-outline-variant/60 py-4 text-sm text-on-surface-variant">Nessun periodo di riduzione configurato</p>
        ) : (
          <ul className="border-y border-outline-variant/60 divide-y divide-surface-container">
            {visibleAdjustments.map((adjustment) => (
              <li key={adjustment.id} className="py-4">
                <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                  <div className="min-w-0">
                    <p className="text-base font-medium text-on-surface">
                      Dal <time dateTime={adjustment.startDate}>{formatDateIsoIt(adjustment.startDate)}</time> al <time dateTime={adjustment.endDate}>{formatDateIsoIt(adjustment.endDate)}</time>
                    </p>
                    {adjustment.notes && <p className="mt-1 break-words text-sm text-on-surface-variant">{adjustment.notes}</p>}
                    {adjustment.deletedAt && (
                      <p className="mt-1 text-sm text-error">
                        Annullato il <time dateTime={adjustment.deletedAt}>{new Intl.DateTimeFormat("it-IT", { dateStyle: "short", timeStyle: "short" }).format(new Date(adjustment.deletedAt))}</time>
                        {adjustment.deletionReason ? ` · ${adjustment.deletionReason}` : ""}
                      </p>
                    )}
                  </div>
                  <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 sm:justify-end">
                    {adjustment.deletedAt ? (
                      <StatusBadge kind="neutral">Annullato</StatusBadge>
                    ) : (
                      <>
                        <StatusBadge kind={adjustment.reductionPercent === 100 ? "error" : "warning"}>−{adjustment.reductionPercent}%</StatusBadge>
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
                          className="inline-flex min-h-11 items-center gap-2 rounded-sm px-3 text-sm font-medium text-primary transition-colors hover:bg-surface-container-low focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus active:bg-surface-container"
                        >
                          <Pencil className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" />
                          Modifica
                        </button>
                        <button
                          type="button"
                          disabled={busy}
                          aria-label={`Annulla riduzione dal ${formatDateIsoIt(adjustment.startDate)}`}
                          onClick={() => void deleteAdjustment(adjustment)}
                          className="inline-flex min-h-11 items-center gap-2 rounded-sm px-3 text-sm font-medium text-error transition-colors hover:bg-error-container/40 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus active:bg-error-container/60 disabled:cursor-not-allowed disabled:opacity-50"
                        >
                          <Trash2 className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" />
                          Annulla
                        </button>
                      </>
                    )}
                  </div>
                </div>
                {adjustment.audits.length > 0 && (
                  <details className="mt-2 text-sm text-on-surface-variant">
                    <summary className="flex min-h-11 w-fit cursor-pointer items-center rounded-sm px-2 font-medium text-on-surface hover:bg-surface-container-low focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus">
                      Storico modifiche ({adjustment.audits.length})
                    </summary>
                    <ul className="space-y-3 border-t border-surface-container py-3 pl-2">
                      {adjustment.audits.map((audit) => (
                        <li key={audit.id}>
                          <p>{audit.action === "CREATE" ? "Creazione" : audit.action === "DELETE" ? "Annullamento" : "Rettifica"} del <time dateTime={audit.editedAt}>{new Intl.DateTimeFormat("it-IT", { dateStyle: "short", timeStyle: "short" }).format(new Date(audit.editedAt))}</time></p>
                          {audit.reason && <p className="mt-0.5 text-on-surface">Motivo: {audit.reason}</p>}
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

      <form onSubmit={submit} className="mt-6 rounded-sm bg-surface-container-low p-4 sm:p-5">
        <h3 className="text-base font-semibold text-on-surface">{editing ? "Rettifica periodo" : "Nuovo periodo"}</h3>
        <div className="mt-5 grid grid-cols-1 gap-x-6 gap-y-5 sm:grid-cols-2">
          <div>
            <label htmlFor="adjustment-start" className={labelClass}>Data inizio</label>
            <input id="adjustment-start" name="startDate" type="date" autoComplete="off" required value={form.startDate} onChange={(event) => update("startDate", event.target.value)} className={inputClass} />
          </div>
          <div>
            <label htmlFor="adjustment-end" className={labelClass}>Data fine</label>
            <input id="adjustment-end" name="endDate" type="date" autoComplete="off" required value={form.endDate} onChange={(event) => update("endDate", event.target.value)} className={inputClass} />
          </div>
          <div className="sm:col-span-2">
            <label htmlFor="adjustment-percent" className={labelClass}>Riduzione percentuale</label>
            <div className="mt-2 flex flex-wrap items-center gap-3">
              <input id="adjustment-percent" name="reductionPercent" type="number" inputMode="decimal" autoComplete="off" required min="1" max="100" step="0.01" value={form.reductionPercent} onChange={(event) => update("reductionPercent", event.target.value)} className={`${inputClass} mt-0 w-28 tabular-nums`} />
              <span className="text-sm text-on-surface-variant">% sull’orario contrattuale</span>
            </div>
          </div>
          <div className="sm:col-span-2">
            <label htmlFor="adjustment-notes" className={labelClass}>Note</label>
            <textarea id="adjustment-notes" name="notes" autoComplete="off" rows={3} maxLength={2000} value={form.notes} onChange={(event) => update("notes", event.target.value)} className={`${inputClass} min-h-24 resize-y py-3`} />
          </div>
          {editing && (
            <div className="sm:col-span-2">
              <label htmlFor="adjustment-reason" className={labelClass}>Motivo rettifica</label>
              <input id="adjustment-reason" name="reason" type="text" autoComplete="off" maxLength={2000} value={form.reason} onChange={(event) => update("reason", event.target.value)} className={inputClass} />
            </div>
          )}
        </div>
        {error && <p role="alert" className="mt-4 text-sm font-medium text-error">{error}</p>}
        <div className="mt-5 flex flex-col gap-2 border-t border-outline-variant/60 pt-4 sm:flex-row sm:flex-wrap">
          <button type="submit" disabled={busy} aria-busy={busy} className="inline-flex min-h-11 items-center justify-center gap-2 whitespace-nowrap rounded-sm bg-primary px-4 text-sm font-medium text-on-primary transition-colors hover:bg-primary-container focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus active:bg-primary-container disabled:cursor-not-allowed disabled:opacity-50">
            {editing ? <Pencil className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" /> : <Plus className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" />}
            {busy ? "Salvataggio…" : editing ? "Salva rettifica" : "Aggiungi periodo"}
          </button>
          {editing && (
            <button type="button" onClick={() => { setEditing(null); setForm(emptyForm); setError(""); }} className={secondaryButtonClass}>
              Annulla rettifica
            </button>
          )}
        </div>
      </form>
    </section>
  );
}
