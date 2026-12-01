"use client";

import { useCallback, useMemo, useRef, useState } from "react";
import { ChevronLeft, ChevronRight, Hourglass, Pencil, Sparkles, X } from "lucide-react";
import { useModalA11y } from "@/hooks/useModalA11y";
import { getShortName } from "@/lib/avatar-utils";
import { todayRome } from "@/lib/tz";
import type { CalendarDay, CalendarEvent } from "./types";
import { TYPE_COLORS, STATUS_COLORS, STATUS_LABELS, SOURCE_LABELS, PREDICTOR_STYLES } from "./types";

const calendarControl = "inline-flex min-h-11 min-w-11 items-center justify-center rounded-lg text-on-surface-variant transition-colors hover:bg-surface-container-low hover:text-on-surface active:bg-surface-container";
const quietButton = "inline-flex min-h-11 items-center justify-center rounded-lg border border-outline-variant/60 px-4 text-sm font-medium text-on-surface transition-colors hover:bg-surface-container-low active:bg-surface-container";

function fullDateLabel(date: string): string {
  return new Intl.DateTimeFormat("it-IT", {
    weekday: "long", day: "numeric", month: "long", year: "numeric",
  }).format(new Date(`${date}T12:00:00Z`));
}

export function CalendarView({
  calendarDays,
  status,
  onRetry,
  calendarMonth: _calendarMonth,
  monthLabel,
  firstDay,
  onChangeMonth,
  onGanttMode,
  onEdit,
}: {
  calendarDays: CalendarDay[];
  status: "loading" | "ready" | "error";
  onRetry: () => void;
  calendarMonth: string;
  monthLabel: string;
  firstDay: number;
  onChangeMonth: (delta: number) => void;
  onSelectEmployee: (id: string) => void;
  onGanttMode?: () => void;
  onEdit?: (event: CalendarEvent) => void;
}) {
  const dayNames = ["Lun", "Mar", "Mer", "Gio", "Ven", "Sab", "Dom"];
  const today = todayRome();

  const allNames = useMemo(() => {
    const names = new Set<string>();
    for (const day of calendarDays) {
      for (const ev of day.events) names.add(ev.employeeName);
    }
    return Array.from(names);
  }, [calendarDays]);
  const [selectedEvent, setSelectedEvent] = useState<CalendarEvent | null>(null);
  const closeEventPopup = useCallback(() => setSelectedEvent(null), []);

  const formatDate = (d: string) => {
    const [, m, day] = d.split("-");
    return `${parseInt(day)}/${parseInt(m)}`;
  };

  const renderEvent = (ev: CalendarEvent, index: number, mobile = false, date?: string) => {
    const isPending = ev.status === "PENDING";
    const isPredictor = ev.source === "PREDICTOR";
    const predictorHint = isPredictor
      ? ` (predittore${ev.confirmedAt ? ", confermato" : ", da confermare"})`
      : "";
    const pillColor = isPredictor
      ? ev.confirmedAt ? PREDICTOR_STYLES.confirmed : PREDICTOR_STYLES.unconfirmed
      : TYPE_COLORS[ev.type] ?? "bg-surface-container-low text-on-surface";
    const label = `${ev.employeeName}, ${ev.typeLabel}${date ? `, ${fullDateLabel(date)}` : ""}${isPending ? " (in attesa)" : ""}${predictorHint}`;

    return (
      <button
        key={mobile ? `mobile-${ev.id}` : index}
        type="button"
        onClick={() => setSelectedEvent(ev)}
        aria-label={label}
        className={`flex items-center gap-1 overflow-hidden rounded-sm px-2 text-left text-xs font-medium leading-tight transition-colors hover:bg-surface-container-high active:bg-surface-container-highest ${mobile ? "min-h-11 w-full" : "min-h-7 w-full [@media(pointer:coarse)]:min-h-11"} ${pillColor} ${isPending ? "opacity-70 ring-1 ring-inset ring-warning/50" : ""}`}
        title={label}
      >
        {isPending && <Hourglass className="h-4 w-4 shrink-0" strokeWidth={1.5} aria-hidden="true" />}
        <span className="truncate">{getShortName(ev.employeeName, allNames)}</span>
        {mobile && <span className="ml-auto shrink-0 text-on-surface-variant">{ev.typeLabel}</span>}
      </button>
    );
  };

  return (
    <section aria-labelledby="leave-calendar-title" className="border-y border-outline-variant/60 bg-surface-container-lowest">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-outline-variant/40 px-2 py-2 sm:px-4">
        <div className="flex items-center gap-1">
          <button type="button" onClick={() => onChangeMonth(-1)} aria-label="Mese precedente" className={calendarControl}>
            <ChevronLeft className="h-5 w-5" strokeWidth={1.5} aria-hidden="true" />
          </button>
          <h2 id="leave-calendar-title" className="min-w-32 text-center font-display text-lg font-semibold capitalize text-on-surface sm:min-w-44">
            {monthLabel}
          </h2>
          <button type="button" onClick={() => onChangeMonth(1)} aria-label="Mese successivo" className={calendarControl}>
            <ChevronRight className="h-5 w-5" strokeWidth={1.5} aria-hidden="true" />
          </button>
        </div>
        {onGanttMode && (
          <button type="button" onClick={onGanttMode} className={quietButton}>
            Vista timeline
          </button>
        )}
      </div>

      {status !== "ready" ? (
        <div role={status === "error" ? "alert" : "status"} className="flex min-h-40 flex-col items-center justify-center gap-3 border-b border-outline-variant/40 px-4 py-8 text-center">
          <p className="text-sm text-on-surface-variant">
            {status === "loading" ? "Caricamento calendario…" : "Il calendario non è stato caricato. Riprova la richiesta."}
          </p>
          {status === "error" && (
            <button type="button" onClick={onRetry} className={quietButton}>Riprova</button>
          )}
        </div>
      ) : (
        <>
      <div className="hidden md:block">
        <div className="grid grid-cols-7 border-b border-outline-variant/40">
          {dayNames.map((d) => (
            <div key={d} className="px-2 py-3 text-center text-xs font-medium text-on-surface-variant">
              {d}
            </div>
          ))}
        </div>

        <div className="grid grid-cols-7">
          {Array.from({ length: firstDay }).map((_, i) => (
            <div key={`empty-${i}`} className="min-h-28 border-b border-r border-surface-container-low bg-surface-container-low/60" />
          ))}

          {calendarDays.map((day) => {
            const isToday = day.date === today;
            const dayNum = parseInt(day.date.split("-")[2]);
            const isWeekend = (() => {
              const d = new Date(day.date);
              return d.getDay() === 0 || d.getDay() === 6;
            })();

            return (
              <div
                key={day.date}
                role="group"
                aria-label={fullDateLabel(day.date)}
                className={`min-h-28 border-b border-r border-surface-container-low p-1.5 ${isWeekend ? "bg-surface-container-low/40" : ""} ${isToday ? "bg-primary/5" : ""}`}
              >
                <span className={`inline-flex h-7 min-w-7 items-center justify-center border-b-2 px-1 text-xs font-semibold tabular-nums ${isToday ? "border-primary text-primary" : "border-transparent text-on-surface-variant"}`}>
                  {dayNum}
                </span>
                <div className="mt-1 space-y-1">
                  {day.events.slice(0, 3).map((ev, i) => renderEvent(ev, i, false, day.date))}
                  {day.events.length > 3 && (
                    <span className="block px-2 text-xs tabular-nums text-on-surface-variant">
                      +{day.events.length - 3}
                    </span>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      <div className="divide-y divide-surface-container-low md:hidden">
        {calendarDays.every((day) => day.events.length === 0) && (
          <p className="px-4 py-6 text-sm text-on-surface-variant">Nessuna assenza nel mese</p>
        )}
        {calendarDays.filter((day) => day.events.length > 0).map((day) => {
          const dayNum = parseInt(day.date.split("-")[2]);
          const weekday = new Date(day.date).toLocaleDateString("it-IT", { weekday: "short" });
          const isToday = day.date === today;
          return (
            <div key={`mobile-${day.date}`} role="group" aria-label={fullDateLabel(day.date)} className={`grid grid-cols-[3rem_minmax(0,1fr)] gap-3 px-3 py-2 ${isToday ? "bg-primary/5" : ""}`}>
              <div className="flex min-h-11 flex-col items-start justify-center border-b-2 border-transparent text-on-surface-variant">
                <span className={`text-sm font-semibold tabular-nums ${isToday ? "text-primary" : ""}`}>{dayNum}</span>
                <span className="text-xs capitalize">{weekday}</span>
              </div>
              <div className="min-w-0 space-y-1">
                {day.events.length > 0
                  ? day.events.map((ev, i) => renderEvent(ev, i, true, day.date))
                  : <span className="flex min-h-11 items-center text-xs text-on-surface-variant">Nessuna assenza</span>}
              </div>
            </div>
          );
        })}
      </div>
        </>
      )}

      <div className="flex flex-wrap gap-x-4 gap-y-2 border-t border-outline-variant/40 px-4 py-3">
        {[
          { label: "Ferie", color: TYPE_COLORS.VACATION },
          { label: "ROL", color: TYPE_COLORS.ROL },
          { label: "Malattia", color: TYPE_COLORS.SICK },
          { label: "Altro", color: TYPE_COLORS.BEREAVEMENT },
        ].map((item) => (
          <span key={item.label} className={`inline-flex items-center rounded-sm px-2 py-1 text-xs font-medium ${item.color}`}>
            {item.label}
          </span>
        ))}
        <span className="inline-flex items-center gap-1 rounded-sm bg-warning-container/45 px-2 py-1 text-xs font-medium text-warning ring-1 ring-inset ring-warning/40">
          <Hourglass className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" /> In attesa
        </span>
        <span className={`inline-flex items-center gap-1 rounded-sm px-2 py-0.5 text-xs font-medium ${PREDICTOR_STYLES.unconfirmed}`}>
          <Sparkles className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" /> Predittore (proposta)
        </span>
        <span className={`inline-flex items-center gap-1 rounded-sm px-2 py-0.5 text-xs font-medium ${PREDICTOR_STYLES.confirmed}`}>
          <Sparkles className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" /> Predittore confermato
        </span>
      </div>

      {selectedEvent && (
        <EventDetailPopup
          event={selectedEvent}
          onClose={closeEventPopup}
          formatDate={formatDate}
          sourceLabels={SOURCE_LABELS}
          onEdit={onEdit ? (ev) => { closeEventPopup(); onEdit(ev); } : undefined}
        />
      )}
    </section>
  );
}

function EventDetailPopup({
  event,
  onClose,
  formatDate,
  sourceLabels,
  onEdit,
}: {
  event: CalendarEvent;
  onClose: () => void;
  formatDate: (d: string) => string;
  sourceLabels: Record<string, string>;
  onEdit?: (event: CalendarEvent) => void;
}) {
  const modalContentRef = useRef<HTMLDivElement>(null);
  useModalA11y(modalContentRef, onClose);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-ink/30 p-4">
      <button type="button" tabIndex={-1} aria-hidden="true" className="absolute inset-0" onClick={onClose} />
      <div
        ref={modalContentRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="calendar-event-dialog-title"
        className="relative max-h-[calc(100dvh-2rem)] w-full max-w-lg overflow-y-auto overscroll-contain rounded-lg bg-surface-container-lowest shadow-elevated"
      >
        <div className="flex items-start justify-between gap-4 border-b border-outline-variant/50 px-5 py-4">
          <div className="min-w-0">
            <h2 id="calendar-event-dialog-title" className="font-display text-xl font-semibold text-on-surface">
              {event.employeeName}
            </h2>
            <div className="mt-3 flex flex-wrap gap-2">
              <span className={`inline-block rounded-sm px-2 py-1 text-xs font-medium ${TYPE_COLORS[event.type] ?? "bg-surface-container-low text-on-surface"}`}>
                {event.typeLabel}
              </span>
              <span className={`inline-block rounded-sm px-2 py-1 text-xs font-medium ${STATUS_COLORS[event.status] ?? ""}`}>
                {STATUS_LABELS[event.status] ?? event.status}
              </span>
            </div>
          </div>
          <button type="button" onClick={onClose} aria-label="Chiudi dettaglio" className={calendarControl}>
            <X className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" />
          </button>
        </div>

        <dl className="divide-y divide-surface-container-low px-5 text-sm">
          <div className="flex items-center justify-between gap-4 py-3">
            <dt className="text-on-surface-variant">Periodo</dt>
            <dd className="text-right font-medium tabular-nums text-on-surface">
              {event.startDate === event.endDate
                ? formatDate(event.startDate)
                : `dal ${formatDate(event.startDate)} al ${formatDate(event.endDate)}`}
            </dd>
          </div>

          {event.hours && (
            <div className="flex items-center justify-between gap-4 py-3">
              <dt className="text-on-surface-variant">Ore</dt>
              <dd className="font-medium tabular-nums text-on-surface">{event.hours} h</dd>
            </div>
          )}

          {event.timeSlots && event.timeSlots.length > 0 && (
            <div className="flex items-center justify-between gap-4 py-3">
              <dt className="text-on-surface-variant">Fascia oraria</dt>
              <dd className="text-right font-medium tabular-nums text-on-surface">
                {event.timeSlots.map((s) => `dalle ${s.from} alle ${s.to}`).join(", ")}
              </dd>
            </div>
          )}

          <div className="flex items-center justify-between gap-4 py-3">
            <dt className="text-on-surface-variant">Origine</dt>
            <dd className="text-right text-on-surface">{sourceLabels[event.source] ?? event.source}</dd>
          </div>

          {event.source === "PREDICTOR" && (
            <div className="flex items-center justify-between gap-4 py-3">
              <dt className="text-on-surface-variant">Stato predittore</dt>
              <dd className={`rounded-sm px-2 py-1 text-xs font-medium ${event.confirmedAt ? STATUS_COLORS.APPROVED : STATUS_COLORS.PENDING}`}>
                {event.confirmedAt ? "Confermato" : "Da confermare"}
              </dd>
            </div>
          )}

          {event.approvedBy && (
            <div className="flex items-center justify-between gap-4 py-3">
              <dt className="text-on-surface-variant">Approvato da</dt>
              <dd className="text-right text-on-surface">{event.approvedBy}</dd>
            </div>
          )}

          {event.approvedAt && (
            <div className="flex items-center justify-between gap-4 py-3">
              <dt className="text-on-surface-variant">Data approvazione</dt>
              <dd className="text-right tabular-nums text-on-surface">
                {new Date(event.approvedAt).toLocaleDateString("it-IT", {
                  day: "2-digit", month: "2-digit", year: "numeric",
                  hour: "2-digit", minute: "2-digit",
                })}
              </dd>
            </div>
          )}

          <div className="flex items-center justify-between gap-4 py-3">
            <dt className="text-on-surface-variant">Creata il</dt>
            <dd className="text-right tabular-nums text-on-surface">
              {new Date(event.createdAt).toLocaleDateString("it-IT", {
                day: "2-digit", month: "2-digit", year: "numeric",
                hour: "2-digit", minute: "2-digit",
              })}
            </dd>
          </div>

          {event.notes && (
            <div className="py-3">
              <dt className="text-on-surface-variant">Note</dt>
              <dd className="mt-2 whitespace-pre-wrap break-words text-on-surface">{event.notes}</dd>
            </div>
          )}
        </dl>

        <div className="flex flex-wrap justify-end gap-2 border-t border-outline-variant/50 px-5 py-4">
          <button type="button" onClick={onClose} className={quietButton}>
            Chiudi
          </button>
          {onEdit && (event.status === "APPROVED" || event.status === "PENDING") && (
            <button
              type="button"
              onClick={() => onEdit(event)}
              className="inline-flex min-h-11 items-center gap-2 rounded-lg bg-primary px-4 text-sm font-semibold text-on-primary transition-colors hover:bg-primary-container active:bg-primary/90"
            >
              <Pencil className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" />
              Modifica
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
