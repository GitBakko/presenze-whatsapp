"use client";

import { useEffect, useRef, useState } from "react";
import { useSession } from "next-auth/react";
import { toast } from "sonner";
import { useModalA11y } from "@/hooks/useModalA11y";
import { useConfirm } from "@/components/ConfirmProvider";
import { X } from "lucide-react";
import { hmToMinutes } from "@/lib/date-utils";
import { formatItDate } from "@/lib/leaves/format";
import type { Employee } from "./types";
import { LEAVE_TYPE_OPTIONS } from "./types";

const labelClass = "mb-1.5 block text-sm font-medium text-on-surface-variant";
const fieldClass = "min-h-11 w-full rounded-lg border border-outline-variant/60 bg-surface-container-lowest px-3 text-base text-on-surface transition-colors focus:border-primary sm:text-sm";
const secondaryButton = "inline-flex min-h-11 items-center justify-center rounded-lg border border-outline-variant/60 px-4 text-sm font-medium text-on-surface transition-colors hover:bg-surface-container-low active:bg-surface-container";

export function CreateLeaveModal({
  employees,
  onClose,
  onCreated,
  loading,
  setLoading,
}: {
  employees: Employee[];
  onClose: () => void;
  onCreated: () => void;
  loading: boolean;
  setLoading: (v: boolean) => void;
}) {
  const modalContentRef = useRef<HTMLDivElement>(null);
  useModalA11y(modalContentRef, onClose);

  const confirm = useConfirm();

  const { data: modalSession } = useSession();
  const modalRole = modalSession?.user?.role ?? "EMPLOYEE";
  const modalEmployeeId = modalSession?.user?.employeeId ?? null;
  const isModalAdmin = modalRole === "ADMIN";

  const [employeeId, setEmployeeId] = useState("");
  const [type, setType] = useState("VACATION");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [hours, setHours] = useState("");
  const [timeFrom, setTimeFrom] = useState("");
  const [timeTo, setTimeTo] = useState("");
  const [sickProtocol, setSickProtocol] = useState("");
  const [notes, setNotes] = useState("");
  const [error, setError] = useState("");
  const [preview, setPreview] = useState<null | {
    effectiveDays: number | null;
    breakdown?: Array<{ date: string; working: boolean; reason?: string; reductionPercent?: number; effectiveMinutes?: number }>;
    hoursMode?: boolean;
    effectiveMinutes?: number;
  }>(null);

  const needsHours = ["ROL", "BEREAVEMENT", "MARRIAGE", "LAW_104", "MEDICAL_VISIT"].includes(type);
  const isSick = type === "SICK";
  const isHalfDay = type === "VACATION_HALF_AM" || type === "VACATION_HALF_PM";

  // Resolved employee id for the preview (admin picks, employee uses own).
  const previewEmployeeId = isModalAdmin ? employeeId : (modalEmployeeId ?? "");
  // For half-day requests endDate is implicitly startDate; for normal ranges
  // we want a preview as soon as both dates are filled.
  const previewEndDate = isHalfDay ? startDate : endDate;

  useEffect(() => {
    if (!previewEmployeeId || !startDate || !previewEndDate || !type) {
      setPreview(null);
      return;
    }
    if (startDate > previewEndDate) {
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
            employeeId: previewEmployeeId,
            startDate,
            endDate: previewEndDate,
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
  }, [previewEmployeeId, startDate, previewEndDate, type]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");

    const resolvedEmpId = isModalAdmin ? employeeId : (modalEmployeeId ?? "");
    if (!resolvedEmpId || !startDate) {
      setError(isModalAdmin ? "Seleziona dipendente e data" : "Seleziona la data");
      return;
    }

    const payload = {
      employeeId: resolvedEmpId,
      type,
      startDate,
      endDate: isHalfDay ? startDate : (endDate || startDate),
      hours: needsHours
        ? (timeFrom && timeTo
            ? Math.round(((hmToMinutes(timeTo) - hmToMinutes(timeFrom)) / 60) * 10) / 10
            : parseFloat(hours) || null)
        : null,
      timeSlots: needsHours && timeFrom && timeTo
        ? [{ from: timeFrom, to: timeTo }]
        : null,
      sickProtocol: isSick ? sickProtocol || null : null,
      notes: notes || null,
    };

    setLoading(true);
    try {
      const res = await fetch("/api/leaves", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      if (!res.ok) {
        const errBody = await res.json().catch(() => ({} as { error?: string; reason?: string }));
        if (errBody.error === "OVERLAP_BLOCK") {
          toast.error(`Conflitto: ${errBody.reason ?? "richiesta sovrapposta"}`);
          return;
        }
        if (errBody.error === "OVERLAP_REQUIRES_CONFIRM") {
          const proceed = await confirm({
            title: "Conflitto rilevato",
            message: "Esiste una richiesta in conflitto. Procedere comunque?",
            confirmLabel: "Conferma e crea",
          });
          if (!proceed) return;
          const retry = await fetch("/api/leaves", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ ...payload, confirmOverride: true }),
          });
          if (!retry.ok) {
            const retryErr = await retry.json().catch(() => ({} as { error?: string }));
            toast.error(retryErr.error ?? "Impossibile creare la richiesta");
            return;
          }
          onCreated();
          return;
        }
        if (errBody.error === "VALIDATION_FAILED") {
          toast.error("Dati non validi: verifica i campi obbligatori");
          return;
        }
        toast.error(errBody.error ?? "Errore creazione richiesta");
        return;
      }

      onCreated();
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-ink/30 p-4">
      <button type="button" tabIndex={-1} aria-hidden="true" className="absolute inset-0" onClick={onClose} />
      <div
        ref={modalContentRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="create-leave-dialog-title"
        className="relative max-h-[calc(100dvh-2rem)] w-full max-w-2xl overflow-y-auto overscroll-contain rounded-lg bg-surface-container-lowest font-body shadow-elevated"
      >
        <div className="flex items-center justify-between gap-4 border-b border-outline-variant/50 px-5 py-3">
          <h2 id="create-leave-dialog-title" className="font-display text-xl font-semibold text-on-surface">Nuova richiesta</h2>
          <button type="button" onClick={onClose} aria-label="Chiudi" className="inline-flex min-h-11 min-w-11 shrink-0 items-center justify-center rounded-lg text-on-surface-variant transition-colors hover:bg-surface-container-low hover:text-on-surface active:bg-surface-container">
            <X className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-5 p-5">
          <div className={`grid gap-4 ${isModalAdmin ? "sm:grid-cols-2" : ""}`}>
            {isModalAdmin ? (
              <div>
                <label htmlFor="create-leave-employee" className={labelClass}>Dipendente</label>
                <select
                  id="create-leave-employee"
                  name="employeeId"
                  autoComplete="off"
                  value={employeeId}
                  onChange={(e) => setEmployeeId(e.target.value)}
                  className={fieldClass}
                >
                  <option value="">Seleziona…</option>
                  {employees.map((emp) => (
                    <option key={emp.id} value={emp.id}>{emp.name}</option>
                  ))}
                </select>
              </div>
            ) : null}

            <div>
              <label htmlFor="create-leave-type" className={labelClass}>Tipo</label>
              <select
                id="create-leave-type"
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
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="create-leave-start" className={labelClass}>
                {isHalfDay ? "Data" : "Data inizio"}
              </label>
              <input
                id="create-leave-start"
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
                <label htmlFor="create-leave-end" className={labelClass}>Data fine</label>
                <input
                  id="create-leave-end"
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
                  <label htmlFor="create-leave-from" className={labelClass}>Dalle</label>
                  <input
                    id="create-leave-from"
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
                  <label htmlFor="create-leave-to" className={labelClass}>Alle</label>
                  <input
                    id="create-leave-to"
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
                <label htmlFor="create-leave-hours" className={labelClass}>
                  Ore totali {timeFrom && timeTo ? "(calcolate)" : ""}
                </label>
                <input
                  id="create-leave-hours"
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
              <label htmlFor="create-leave-protocol" className={labelClass}>Protocollo INPS (opzionale)</label>
              <input
                id="create-leave-protocol"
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
            <label htmlFor="create-leave-notes" className={labelClass}>Note (opzionale)</label>
            <textarea
              id="create-leave-notes"
              name="notes"
              autoComplete="off"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              rows={3}
              className={`${fieldClass} min-h-20 py-3`}
            />
          </div>

          {error && (
            <p role="alert" className="border-l-2 border-error bg-error-container/30 px-3 py-2 text-sm font-medium text-error">{error}</p>
          )}

          <div className="flex flex-wrap justify-end gap-2 border-t border-outline-variant/50 pt-4">
            <button type="button" onClick={onClose} className={secondaryButton}>
              Annulla
            </button>
            <button
              type="submit"
              disabled={loading}
              aria-busy={loading}
              className="inline-flex min-h-11 items-center justify-center rounded-lg bg-primary px-5 text-sm font-semibold text-on-primary transition-colors hover:bg-primary-container active:bg-primary/90 disabled:cursor-not-allowed disabled:opacity-55"
            >
              {loading ? "Salvataggio…" : "Crea richiesta"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
