"use client";

import { useCallback, useMemo, useRef, useState } from "react";
import { ChevronLeft, ChevronRight, Hourglass, Pencil, Sparkles, X } from "lucide-react";
import { useModalA11y } from "@/hooks/useModalA11y";
import { getShortName } from "@/lib/avatar-utils";
import { todayRome } from "@/lib/tz";
import type { CalendarDay, CalendarEvent } from "./types";
import { TYPE_COLORS, STATUS_COLORS, STATUS_LABELS, SOURCE_LABELS, PREDICTOR_STYLES } from "./types";

export function CalendarView({
  calendarDays,
  calendarMonth: _calendarMonth,
  monthLabel,
  firstDay,
  onChangeMonth,
  onGanttMode,
  onEdit,
}: {
  calendarDays: CalendarDay[];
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

  // Collect all employee names for homonym disambiguation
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

  return (
    <div className="rounded-xl border border-outline-variant/30 bg-surface-container-lowest shadow-sm">
      {/* Month nav */}
      <div className="flex items-center justify-between border-b border-surface-container px-5 py-3">
        <div className="flex items-center gap-1">
          <button onClick={() => onChangeMonth(-1)} aria-label="Mese precedente" className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-lg text-on-surface-variant hover:bg-surface-container-high">
            <ChevronLeft className="h-5 w-5" />
          </button>
          <h3 className="font-display text-sm font-bold uppercase tracking-wider text-primary capitalize">
            {monthLabel}
          </h3>
          <button onClick={() => onChangeMonth(1)} aria-label="Mese successivo" className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-lg text-on-surface-variant hover:bg-surface-container-high">
            <ChevronRight className="h-5 w-5" />
          </button>
        </div>
        {onGanttMode && (
          <button
            onClick={onGanttMode}
            className="rounded-lg bg-surface-container px-3 py-1.5 text-xs font-semibold text-on-surface-variant hover:bg-surface-container-high"
          >
            Vista timeline
          </button>
        )}
      </div>

      {/* Day headers */}
      <div className="grid grid-cols-7 border-b border-surface-container">
        {dayNames.map((d) => (
          <div key={d} className="py-2 text-center text-xs font-semibold uppercase tracking-wider text-outline-variant">
            {d}
          </div>
        ))}
      </div>

      {/* Day cells */}
      <div className="grid grid-cols-7">
        {Array.from({ length: firstDay }).map((_, i) => (
          <div key={`empty-${i}`} className="min-h-[80px] border-b border-r border-surface-container-low bg-surface-container-low" />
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
              className={`min-h-[80px] border-b border-r border-surface-container-low p-1.5 ${isWeekend ? "bg-surface-container-low/50" : ""} ${isToday ? "bg-primary/5" : ""}`}
            >
              <span className={`inline-flex h-6 w-6 items-center justify-center rounded-full text-xs font-bold ${isToday ? "bg-primary text-white" : "text-on-surface-variant"}`}>
                {dayNum}
              </span>
              <div className="mt-0.5 space-y-0.5">
                {day.events.slice(0, 3).map((ev, i) => {
                  const isPending = ev.status === "PENDING";
                  const isPredictor = ev.source === "PREDICTOR";
                  const predictorHint = isPredictor
                    ? ` (predittore${ev.confirmedAt ? ", confermato" : ", da confermare"})`
                    : "";
                  // Predictor days replace the type color with the violet ghost
                  // style: dashed = proposta, solid = confermata.
                  const pillColor = isPredictor
                    ? ev.confirmedAt ? PREDICTOR_STYLES.confirmed : PREDICTOR_STYLES.unconfirmed
                    : TYPE_COLORS[ev.type] ?? "bg-surface-container-high text-on-surface";
                  return (
                    <button
                      key={i}
                      onClick={() => setSelectedEvent(ev)}
                      aria-label={`${ev.employeeName} — ${ev.typeLabel}${isPending ? " (in attesa)" : ""}${predictorHint}`}
                      className={`block w-full truncate rounded px-1 py-0.5 text-left text-[10px] font-semibold leading-tight ${pillColor} ${isPending ? "opacity-60 ring-1 ring-inset ring-yellow-400 ring-offset-0" : ""}`}
                      title={`${ev.employeeName} — ${ev.typeLabel}${isPending ? " (in attesa)" : ""}${predictorHint}`}
                    >
                      {isPending && <Hourglass className="mr-0.5 inline h-2.5 w-2.5" />}{isPredictor && <Sparkles className="mr-0.5 inline h-2.5 w-2.5" />}{getShortName(ev.employeeName, allNames)}
                    </button>
                  );
                })}
                {day.events.length > 3 && (
                  <span className="block text-center text-[10px] text-outline-variant">
                    +{day.events.length - 3}
                  </span>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* Legend */}
      <div className="flex flex-wrap gap-3 border-t border-surface-container px-5 py-3">
        {[
          { label: "Ferie", color: "bg-blue-100 text-blue-800" },
          { label: "ROL", color: "bg-amber-100 text-amber-800" },
          { label: "Malattia", color: "bg-red-100 text-red-800" },
          { label: "Altro", color: "bg-purple-100 text-purple-800" },
        ].map((item) => (
          <span key={item.label} className={`inline-flex items-center gap-1 rounded px-2 py-0.5 text-[10px] font-semibold ${item.color}`}>
            {item.label}
          </span>
        ))}
        <span className="inline-flex items-center gap-1 rounded px-2 py-0.5 text-[10px] font-semibold bg-yellow-50 text-yellow-700 ring-1 ring-inset ring-yellow-400">
          <Hourglass className="h-2.5 w-2.5" /> In attesa
        </span>
        <span className={`inline-flex items-center gap-1 rounded px-2 py-0.5 text-[10px] font-semibold ${PREDICTOR_STYLES.unconfirmed}`}>
          <Sparkles className="h-2.5 w-2.5" /> Predittore (proposta)
        </span>
        <span className={`inline-flex items-center gap-1 rounded px-2 py-0.5 text-[10px] font-semibold ${PREDICTOR_STYLES.confirmed}`}>
          <Sparkles className="h-2.5 w-2.5" /> Predittore confermato
        </span>
      </div>

      {/* Popup dettaglio richiesta */}
      {selectedEvent && (
        <EventDetailPopup
          event={selectedEvent}
          onClose={closeEventPopup}
          formatDate={formatDate}
          sourceLabels={SOURCE_LABELS}
          onEdit={onEdit ? (ev) => { closeEventPopup(); onEdit(ev); } : undefined}
        />
      )}
    </div>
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
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/30 p-4">
      <button type="button" tabIndex={-1} aria-hidden="true" className="absolute inset-0" onClick={onClose} />
      <div
        ref={modalContentRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="calendar-event-dialog-title"
        className="relative max-h-[calc(100dvh-2rem)] w-full max-w-md overflow-y-auto overscroll-contain rounded-xl bg-surface-container-lowest p-6 shadow-elevated"
      >
        <div className="mb-4 flex items-start justify-between">
          <div>
            <h3 id="calendar-event-dialog-title" className="font-display text-base font-semibold text-on-surface">
              {event.employeeName}
            </h3>
            <span className={`mt-1 inline-block rounded-full px-2.5 py-0.5 text-xs font-bold ${TYPE_COLORS[event.type] ?? "bg-surface-container-high text-on-surface"}`}>
              {event.typeLabel}
            </span>
            <span className={`ml-2 inline-block rounded-full px-2.5 py-0.5 text-xs font-bold ${STATUS_COLORS[event.status] ?? ""}`}>
              {STATUS_LABELS[event.status] ?? event.status}
            </span>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Chiudi dettaglio"
            className="flex min-h-11 min-w-11 items-center justify-center rounded-lg text-on-surface-variant transition-colors hover:bg-surface-container focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/30"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <div className="space-y-3 text-sm">
          <div className="flex items-center justify-between rounded-lg bg-surface-container-low px-3 py-2">
            <span className="text-xs font-medium text-on-surface-variant">Periodo</span>
            <span className="font-semibold text-on-surface">
              {event.startDate === event.endDate
                ? formatDate(event.startDate)
                : `${formatDate(event.startDate)} → ${formatDate(event.endDate)}`}
            </span>
          </div>

          {event.hours && (
            <div className="flex items-center justify-between rounded-lg bg-surface-container-low px-3 py-2">
              <span className="text-xs font-medium text-on-surface-variant">Ore</span>
              <span className="font-semibold text-on-surface">{event.hours}h</span>
            </div>
          )}

          {event.timeSlots && event.timeSlots.length > 0 && (
            <div className="flex items-center justify-between rounded-lg bg-surface-container-low px-3 py-2">
              <span className="text-xs font-medium text-on-surface-variant">Fascia oraria</span>
              <span className="font-semibold text-on-surface">
                {event.timeSlots.map((s) => `${s.from} – ${s.to}`).join(", ")}
              </span>
            </div>
          )}

          <div className="flex items-center justify-between rounded-lg bg-surface-container-low px-3 py-2">
            <span className="text-xs font-medium text-on-surface-variant">Origine</span>
            <span className="text-xs text-on-surface">
              {sourceLabels[event.source] ?? event.source}
            </span>
          </div>

          {event.source === "PREDICTOR" && (
            <div className="flex items-center justify-between rounded-lg bg-surface-container-low px-3 py-2">
              <span className="text-xs font-medium text-on-surface-variant">Stato predittore</span>
              <span className={`inline-block rounded-full px-2 py-0.5 text-[11px] font-bold ${event.confirmedAt ? "bg-success-container text-success" : "bg-warning-container text-warning"}`}>
                {event.confirmedAt ? "Confermato" : "Da confermare"}
              </span>
            </div>
          )}

          {event.approvedBy && (
            <div className="flex items-center justify-between rounded-lg bg-surface-container-low px-3 py-2">
              <span className="text-xs font-medium text-on-surface-variant">Approvato da</span>
              <span className="text-xs text-on-surface">{event.approvedBy}</span>
            </div>
          )}

          {event.approvedAt && (
            <div className="flex items-center justify-between rounded-lg bg-surface-container-low px-3 py-2">
              <span className="text-xs font-medium text-on-surface-variant">Data approvazione</span>
              <span className="text-xs text-on-surface">
                {new Date(event.approvedAt).toLocaleDateString("it-IT", {
                  day: "2-digit", month: "2-digit", year: "numeric",
                  hour: "2-digit", minute: "2-digit",
                })}
              </span>
            </div>
          )}

          <div className="flex items-center justify-between rounded-lg bg-surface-container-low px-3 py-2">
            <span className="text-xs font-medium text-on-surface-variant">Creata il</span>
            <span className="text-xs text-on-surface">
              {new Date(event.createdAt).toLocaleDateString("it-IT", {
                day: "2-digit", month: "2-digit", year: "numeric",
                hour: "2-digit", minute: "2-digit",
              })}
            </span>
          </div>

          {event.notes && (
            <div className="rounded-lg bg-surface-container-low px-3 py-2">
              <span className="text-xs font-medium text-on-surface-variant">Note</span>
              <p className="mt-1 text-xs text-on-surface">{event.notes}</p>
            </div>
          )}
        </div>

        <div className="mt-5 flex justify-end gap-2">
          {onEdit && (event.status === "APPROVED" || event.status === "PENDING") && (
            <button
              onClick={() => onEdit(event)}
              className="inline-flex items-center gap-1.5 rounded-md bg-primary px-4 py-2 text-sm font-semibold text-on-primary hover:bg-primary-container"
            >
              <Pencil className="h-4 w-4" />
              Modifica
            </button>
          )}
          <button
            onClick={onClose}
            className="rounded-md bg-surface-container px-4 py-2 text-sm font-medium text-on-surface-variant hover:bg-surface-container-high"
          >
            Chiudi
          </button>
        </div>
      </div>
    </div>
  );
}
