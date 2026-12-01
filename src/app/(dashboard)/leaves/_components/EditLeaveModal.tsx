"use client";

import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { X } from "lucide-react";
import { useModalA11y } from "@/hooks/useModalA11y";
import { useConfirm } from "@/components/ConfirmProvider";
import { hmToMinutes } from "@/lib/date-utils";
import { formatItDate } from "@/lib/leaves/format";
import type { LeaveRequest } from "./types";
import { LEAVE_TYPE_OPTIONS } from "./types";

const labelClass = "mb-1.5 block text-sm font-medium text-on-surface-variant";
const fieldClass = "min-h-11 w-full rounded-lg border border-outline-variant/60 bg-surface-container-lowest px-3 text-base text-on-surface transition-colors focus:border-primary sm:text-sm";
const secondaryButton = "inline-flex min-h-11 items-center justify-center rounded-lg border border-outline-variant/60 px-4 text-sm font-medium text-on-surface transition-colors hover:bg-surface-container-low active:bg-surface-container";

interface EditEntry {
  id: string;
  editedAt: string;
  editedBy: string | null;
  changedFields: string[];
  reason: string | null;
}

export interface EditLeaveModalProps {
  request: LeaveRequest;
  onClose: () => void;
  onSaved: () => void;
}

export function EditLeaveModal({ request, onClose, onSaved }: EditLeaveModalProps) {
  const modalContentRef = useRef<HTMLDivElement>(null);
  const confirm = useConfirm();

  // ── Form state, prefilled from request ──
  const [type, setType] = useState<string>(request.type);
  const [startDate, setStartDate] = useState<string>(request.startDate);
  const [endDate, setEndDate] = useState<string>(request.endDate);
  const [hours, setHours] = useState<string>(request.hours != null ? String(request.hours) : "");
  const initialSlot = request.timeSlots && request.timeSlots.length > 0 ? request.timeSlots[0] : null;
  const [timeFrom, setTimeFrom] = useState<string>(initialSlot?.from ?? "");
  const [timeTo, setTimeTo] = useState<string>(initialSlot?.to ?? "");
  const [sickProtocol, setSickProtocol] = useState<string>(request.sickProtocol ?? "");
  const [notes, setNotes] = useState<string>(request.notes ?? "");
  const [reason, setReason] = useState<string>("");
  const [submitting, setSubmitting] = useState(false);

  const [preview, setPreview] = useState<null | {
    effectiveDays: number | null;
    breakdown?: Array<{ date: string; working: boolean; reason?: string; reductionPercent?: number; effectiveMinutes?: number }>;
    hoursMode?: boolean;
    effectiveMinutes?: number;
  }>(null);

  const [history, setHistory] = useState<EditEntry[] | null>(null);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [historyLoading, setHistoryLoading] = useState(false);

  const needsHours = ["ROL", "BEREAVEMENT", "MARRIAGE", "LAW_104", "MEDICAL_VISIT"].includes(type);
  const isSick = type === "SICK";
  const isHalfDay = type === "VACATION_HALF_AM" || type === "VACATION_HALF_PM";

  // For half-day requests endDate is implicitly startDate.
  const effectiveEndDate = isHalfDay ? startDate : endDate;

  // ── Dirty detection ──
  const initialSlotsKey = JSON.stringify(request.timeSlots ?? []);
  const currentSlotsKey = JSON.stringify(
    needsHours && timeFrom && timeTo ? [{ from: timeFrom, to: timeTo }] : []
  );
  const initialHoursKey = request.hours != null ? String(request.hours) : "";
  const isDirty =
    type !== request.type ||
    startDate !== request.startDate ||
    effectiveEndDate !== request.endDate ||
    hours !== initialHoursKey ||
    currentSlotsKey !== initialSlotsKey ||
    sickProtocol !== (request.sickProtocol ?? "") ||
    notes !== (request.notes ?? "") ||
    reason !== "";

  // ── Close handler with dirty-confirm ──
  async function handleClose() {
    if (isDirty) {
      const ok = await confirm({
        title: "Annullare le modifiche?",
        message: "Le modifiche non salvate andranno perse.",
        confirmLabel: "Sì, annulla",
        cancelLabel: "Continua a modificare",
      });
      if (!ok) return;
    }
    onClose();
  }

  useModalA11y(modalContentRef, handleClose);

  // ── Preview effect (working days) ──
  useEffect(() => {
    if (!request.employeeId || !startDate || !effectiveEndDate || !type) {
      setPreview(null);
      return;
    }
    if (startDate > effectiveEndDate) {
      setPreview(null);
      return;
    }

    let cancelled = false;
    const handle = setTimeout(async () => {
      try {
        const res = await fetch("/api/leaves/preview-days", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            employeeId: request.employeeId,
            startDate,
            endDate: effectiveEndDate,
            type,
          }),
        });
        if (cancelled) return;
        if (!res.ok) {
          setPreview(null);
          return;
        }
        const data = await res.json();
        if (cancelled) return;
        setPreview(data);
      } catch {
        if (!cancelled) setPreview(null);
      }
    }, 300);
    return () => {
      cancelled = true;
      clearTimeout(handle);
    };
  }, [request.employeeId, startDate, effectiveEndDate, type]);

  // ── History lazy load on first expand ──
  useEffect(() => {
    if (!historyOpen || history !== null) return;
    setHistoryLoading(true);
    fetch(`/api/leaves/${request.id}/edits`)
      .then(r => (r.ok ? r.json() : []))
      .then((data: EditEntry[]) => setHistory(data))
      .catch(() => setHistory([]))
      .finally(() => setHistoryLoading(false));
  }, [historyOpen, history, request.id]);

  // ── Submit ──
  async function handleSubmit(confirmOverride = false) {
    setSubmitting(true);
    try {
      const computedHours = needsHours
        ? (timeFrom && timeTo
            ? Math.round(((hmToMinutes(timeTo) - hmToMinutes(timeFrom)) / 60) * 10) / 10
            : (hours === "" ? null : parseFloat(hours) || null))
        : null;

      const computedTimeSlots = needsHours && timeFrom && timeTo
        ? [{ from: timeFrom, to: timeTo }]
        : null;

      const payload: Record<string, unknown> = {
        version: request.version,
        type,
        startDate,
        endDate: effectiveEndDate,
        hours: computedHours,
        timeSlots: computedTimeSlots,
        sickProtocol: isSick ? (sickProtocol || null) : null,
        notes: notes || null,
      };
      if (reason.trim()) payload.reason = reason.trim();
      if (confirmOverride) payload.confirmOverride = true;

      const res = await fetch(`/api/leaves/${request.id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      if (!res.ok) {
        const err = await res
          .json()
          .catch(() => ({} as { error?: string; message?: string }));

        if (err.error === "OVERLAP_REQUIRES_CONFIRM") {
          const proceed = await confirm({
            title: "Conflitto rilevato",
            message: "Esiste una richiesta in conflitto. Procedere comunque?",
            confirmLabel: "Conferma e salva",
          });
          if (proceed) {
            await handleSubmit(true);
          }
          return;
        }
        if (err.error === "STALE_STATE") {
          toast.error("La richiesta è stata modificata da qualcun altro. Ricarica la pagina.");
          return;
        }
        if (err.error === "OVERLAP_BLOCK") {
          toast.error(`Conflitto: ${err.message ?? "richiesta sovrapposta"}`);
          return;
        }
        if (err.error === "EDIT_NOT_ALLOWED_REJECTED") {
          toast.error("Non si possono modificare richieste rifiutate");
          return;
        }
        if (err.error === "VALIDATION_FAILED") {
          toast.error("Dati non validi: verifica i campi");
          return;
        }
        if (err.error === "INVALID_RANGE") {
          toast.error("Intervallo date non valido");
          return;
        }
        toast.error(err.error ?? err.message ?? "Errore modifica");
        return;
      }

      toast.success("Richiesta modificata");
      onSaved();
      onClose();
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-ink/30 p-4">
      <button type="button" tabIndex={-1} aria-hidden="true" className="absolute inset-0" onClick={handleClose} />
      <div
        ref={modalContentRef}
        className="relative max-h-[calc(100dvh-2rem)] w-full max-w-2xl overflow-y-auto overscroll-contain rounded-lg bg-surface-container-lowest font-body shadow-elevated"
        role="dialog"
        aria-modal="true"
        aria-labelledby="edit-leave-title"
      >
        <div className="flex items-start justify-between gap-4 border-b border-outline-variant/50 px-5 py-3">
          <h2 id="edit-leave-title" className="py-2 font-display text-xl font-semibold text-on-surface">
            Modifica richiesta di {request.employeeName}
          </h2>
          <button
            type="button"
            onClick={handleClose}
            aria-label="Chiudi"
            className="inline-flex min-h-11 min-w-11 shrink-0 items-center justify-center rounded-lg text-on-surface-variant transition-colors hover:bg-surface-container-low hover:text-on-surface active:bg-surface-container"
          >
            <X className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" />
          </button>
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            handleSubmit(false);
          }}
          className="space-y-5 p-5"
        >
          <div>
            <label htmlFor="edit-leave-type" className={labelClass}>Tipo</label>
            <select
              id="edit-leave-type"
              name="type"
              autoComplete="off"
              value={type}
              onChange={(e) => setType(e.target.value)}
              className={fieldClass}
            >
              {LEAVE_TYPE_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>{opt.label}</option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="edit-leave-start" className={labelClass}>
                {isHalfDay ? "Data" : "Data inizio"}
              </label>
              <input
                id="edit-leave-start"
                name="startDate"
                autoComplete="off"
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                className={fieldClass}
              />
            </div>
            {!isHalfDay && (
              <div>
                <label htmlFor="edit-leave-end" className={labelClass}>Data fine</label>
                <input
                  id="edit-leave-end"
                  name="endDate"
                  autoComplete="off"
                  type="date"
                  value={endDate}
                  onChange={(e) => setEndDate(e.target.value)}
                  className={fieldClass}
                />
              </div>
            )}
          </div>

          {preview && preview.effectiveDays !== null && !preview.hoursMode && (
            <div className="border-l-2 border-primary bg-primary/5 px-4 py-3 text-sm" aria-live="polite">
              <strong className="font-semibold text-on-surface">Userai {preview.effectiveDays} giorni lavorativi.</strong>
              {preview.breakdown && preview.breakdown.filter((b) => !b.working).length > 0 && (
                <div className="mt-2 text-xs leading-5 text-on-surface-variant">
                  Giorni non lavorativi esclusi:{" "}
                  {preview.breakdown
                    .filter((b) => !b.working)
                    .map((b) => `${formatItDate(b.date)} (${b.reason ?? ""})`)
                    .join(", ")}
                </div>
              )}
            </div>
          )}

          {preview?.breakdown?.some((day) => (day.reductionPercent ?? 0) > 0) && (
            <div className="border-l-2 border-primary bg-primary/5 px-4 py-3 text-xs leading-5 text-on-surface-variant" aria-live="polite">
              Riduzione orario: {preview.breakdown
                .filter((day) => (day.reductionPercent ?? 0) > 0)
                .map((day) => `${formatItDate(day.date)} (−${day.reductionPercent}%, ${Math.round(((day.effectiveMinutes ?? 0) / 60) * 100) / 100} h effettive)`)
                .join(", ")}
            </div>
          )}
          {preview?.hoursMode && preview.effectiveMinutes !== undefined && (
            <p className="border-l-2 border-primary pl-3 text-sm tabular-nums text-on-surface-variant" aria-live="polite">
              Orario effettivo disponibile: {Math.round((preview.effectiveMinutes / 60) * 100) / 100} h
            </p>
          )}

          {needsHours && (
            <div className="space-y-4 border-t border-outline-variant/40 pt-5">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label htmlFor="edit-leave-from" className={labelClass}>Dalle</label>
                  <input
                    id="edit-leave-from"
                    name="timeFrom"
                    autoComplete="off"
                    type="time"
                    value={timeFrom}
                    onChange={(e) => {
                      setTimeFrom(e.target.value);
                      if (e.target.value && timeTo) {
                        const mins = hmToMinutes(timeTo) - hmToMinutes(e.target.value);
                        if (mins > 0) setHours(String(Math.round((mins / 60) * 10) / 10));
                      }
                    }}
                    className={fieldClass}
                    placeholder="09:00"
                  />
                </div>
                <div>
                  <label htmlFor="edit-leave-to" className={labelClass}>Alle</label>
                  <input
                    id="edit-leave-to"
                    name="timeTo"
                    autoComplete="off"
                    type="time"
                    value={timeTo}
                    onChange={(e) => {
                      setTimeTo(e.target.value);
                      if (timeFrom && e.target.value) {
                        const mins = hmToMinutes(e.target.value) - hmToMinutes(timeFrom);
                        if (mins > 0) setHours(String(Math.round((mins / 60) * 10) / 10));
                      }
                    }}
                    className={fieldClass}
                    placeholder="10:00"
                  />
                </div>
              </div>
              <div>
                <label htmlFor="edit-leave-hours" className={labelClass}>
                  Ore totali {timeFrom && timeTo ? "(calcolate)" : ""}
                </label>
                <input
                  id="edit-leave-hours"
                  name="hours"
                  autoComplete="off"
                  inputMode="decimal"
                  type="number"
                  step="0.5"
                  min="0.5"
                  value={hours}
                  onChange={(e) => setHours(e.target.value)}
                  readOnly={!!(timeFrom && timeTo)}
                  className={`${fieldClass} tabular-nums ${timeFrom && timeTo ? "bg-surface-container-low text-on-surface-variant" : ""}`}
                  placeholder="Es: 2"
                />
                <p className="mt-2 text-xs leading-5 text-on-surface-variant">
                  Specifica Dalle e Alle per inserire la fascia oraria esatta, oppure lascia vuoti e inserisci solo le ore totali.
                </p>
              </div>
            </div>
          )}

          {isSick && (
            <div className="border-t border-outline-variant/40 pt-5">
              <label htmlFor="edit-leave-protocol" className={labelClass}>Protocollo INPS (opzionale)</label>
              <input
                id="edit-leave-protocol"
                name="sickProtocol"
                autoComplete="off"
                type="text"
                value={sickProtocol}
                onChange={(e) => setSickProtocol(e.target.value)}
                className={fieldClass}
                placeholder="Numero certificato"
              />
            </div>
          )}

          <div>
            <label htmlFor="edit-leave-notes" className={labelClass}>Note (opzionale)</label>
            <textarea
              id="edit-leave-notes"
              name="notes"
              autoComplete="off"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              rows={3}
              maxLength={2000}
              className={`${fieldClass} min-h-20 py-3`}
            />
          </div>

          <div>
            <label htmlFor="edit-leave-reason" className={labelClass}>Motivo modifica (interno, opzionale)</label>
            <textarea
              id="edit-leave-reason"
              name="reason"
              autoComplete="off"
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              rows={3}
              maxLength={500}
              className={`${fieldClass} min-h-20 py-3`}
              placeholder="Verrà incluso nelle notifiche al dipendente"
            />
          </div>

          <details
            className="border-y border-outline-variant/50 py-2"
            open={historyOpen}
            onToggle={(e) => setHistoryOpen((e.target as HTMLDetailsElement).open)}
          >
            <summary className="flex min-h-11 cursor-pointer items-center text-sm font-medium text-on-surface-variant transition-colors hover:text-on-surface">
              Storia modifiche
            </summary>
            {historyOpen && historyLoading && (
              <div className="py-2 text-sm text-on-surface-variant" role="status">Caricamento…</div>
            )}
            {historyOpen && history !== null && !historyLoading && history.length === 0 && (
              <div className="py-2 text-sm text-on-surface-variant">Nessuna modifica precedente.</div>
            )}
            {historyOpen && history && history.length > 0 && (
              <ul className="space-y-4 py-3 text-sm">
                {history.map((h) => (
                  <li key={h.id} className="border-l-2 border-outline-variant/60 pl-4">
                    <div className="text-xs tabular-nums text-on-surface-variant">
                      {formatItDate(h.editedAt.slice(0, 10))}, {h.editedBy ?? "Sistema"}
                    </div>
                    <div className="mt-1 break-words text-on-surface">Campi: {h.changedFields.join(", ")}</div>
                    {h.reason && <div className="mt-1 break-words text-xs text-on-surface-variant">Motivo: {h.reason}</div>}
                  </li>
                ))}
              </ul>
            )}
          </details>

          <div className="flex flex-wrap justify-end gap-2 pt-1">
            <button type="button" onClick={handleClose} className={secondaryButton}>
              Annulla
            </button>
            <button
              type="submit"
              disabled={!isDirty || submitting}
              aria-busy={submitting}
              className="inline-flex min-h-11 items-center justify-center rounded-lg bg-primary px-5 text-sm font-semibold text-on-primary transition-colors hover:bg-primary-container active:bg-primary/90 disabled:cursor-not-allowed disabled:opacity-55"
            >
              {submitting ? "Salvataggio…" : "Salva modifiche"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
