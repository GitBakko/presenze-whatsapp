"use client";

import { useMemo } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { getShortName } from "@/lib/avatar-utils";
import { todayRome } from "@/lib/tz";
import type { CalendarDay } from "./types";
import { TYPE_COLORS, PREDICTOR_STYLES } from "./types";

const DAY_START = 9 * 60;
const DAY_END = 18 * 60 + 30;
const DAY_SPAN = DAY_END - DAY_START;
const SLOT_MINUTES = 30;
const SLOT_COUNT = DAY_SPAN / SLOT_MINUTES;

const TIME_LABELS: string[] = [];
for (let m = DAY_START; m <= DAY_END; m += SLOT_MINUTES) {
  const h = Math.floor(m / 60);
  const mm = m % 60;
  TIME_LABELS.push(`${h}:${String(mm).padStart(2, "0")}`);
}

function hmToMin(hm: string): number {
  const [h, m] = hm.split(":").map(Number);
  return h * 60 + m;
}

interface BlockInfo {
  employeeName: string;
  typeLabel: string;
  type: string;
  startMin: number;
  endMin: number;
  status: string;
  source: string;
  confirmedAt: string | null;
}

function mkBlock(ev: CalendarDay["events"][number], startMin: number, endMin: number): BlockInfo {
  return {
    employeeName: ev.employeeName,
    typeLabel: ev.typeLabel,
    type: ev.type,
    startMin,
    endMin,
    status: ev.status,
    source: ev.source,
    confirmedAt: ev.confirmedAt,
  };
}

function resolveBlocks(day: CalendarDay): BlockInfo[] {
  const blocks: BlockInfo[] = [];

  for (const ev of day.events) {
    if (ev.status === "REJECTED") continue;

    if (ev.timeSlots && ev.timeSlots.length > 0) {
      for (const slot of ev.timeSlots) {
        blocks.push(mkBlock(ev, hmToMin(slot.from), hmToMin(slot.to)));
      }
    } else if (ev.type === "VACATION_HALF_AM") {
      blocks.push(mkBlock(ev, DAY_START, 13 * 60));
    } else if (ev.type === "VACATION_HALF_PM") {
      blocks.push(mkBlock(ev, 14 * 60 + 30, DAY_END));
    } else {
      blocks.push(mkBlock(ev, DAY_START, DAY_END));
    }
  }

  return blocks;
}

export function GanttCalendar({
  calendarDays,
  monthLabel,
  onChangeMonth,
  onClose,
}: {
  calendarDays: CalendarDay[];
  monthLabel: string;
  onChangeMonth: (delta: number) => void;
  onClose: () => void;
}) {
  const allNames = useMemo(() => {
    const names = new Set<string>();
    for (const day of calendarDays) {
      for (const ev of day.events) names.add(ev.employeeName);
    }
    return Array.from(names);
  }, [calendarDays]);

  const workingDays = useMemo(() => {
    return calendarDays.filter((d) => {
      const dow = new Date(d.date).getDay();
      return dow >= 1 && dow <= 5;
    });
  }, [calendarDays]);

  const SLOT_HEIGHT = 28;
  const TIMELINE_HEIGHT = SLOT_COUNT * SLOT_HEIGHT;

  return (
    <section aria-labelledby="leave-timeline-title" className="border-y border-outline-variant/60 bg-surface-container-lowest">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-outline-variant/40 px-2 py-2 sm:px-4">
        <div className="flex items-center gap-1">
          <button type="button" onClick={() => onChangeMonth(-1)} aria-label="Mese precedente" className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-lg text-on-surface-variant transition-colors hover:bg-surface-container-low hover:text-on-surface active:bg-surface-container">
            <ChevronLeft className="h-5 w-5" strokeWidth={1.5} aria-hidden="true" />
          </button>
          <h2 id="leave-timeline-title" className="min-w-32 text-center font-display text-lg font-semibold capitalize text-on-surface sm:min-w-44">
            {monthLabel}
          </h2>
          <button type="button" onClick={() => onChangeMonth(1)} aria-label="Mese successivo" className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-lg text-on-surface-variant transition-colors hover:bg-surface-container-low hover:text-on-surface active:bg-surface-container">
            <ChevronRight className="h-5 w-5" strokeWidth={1.5} aria-hidden="true" />
          </button>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="inline-flex min-h-11 items-center justify-center rounded-lg border border-outline-variant/60 px-4 text-sm font-medium text-on-surface transition-colors hover:bg-surface-container-low active:bg-surface-container"
        >
          Vista standard
        </button>
      </div>

      <div className="overflow-x-auto" tabIndex={0} role="region" aria-label="Timeline delle assenze, scorri orizzontalmente per vedere tutti i giorni">
        <div className="inline-flex min-w-full">
          <div className="sticky left-0 z-10 w-16 flex-shrink-0 border-r border-outline-variant/40 bg-surface-container-lowest">
            <div className="h-10 border-b border-outline-variant/40" />
            <div className="relative" style={{ height: TIMELINE_HEIGHT }}>
              {TIME_LABELS.map((label, i) => (
                <div
                  key={i}
                  className="absolute left-0 right-0 border-b border-surface-container-low text-[11px] tabular-nums text-on-surface-variant"
                  style={{ top: i * SLOT_HEIGHT, height: SLOT_HEIGHT }}
                >
                  <span className="absolute -top-[7px] left-1 bg-surface-container-lowest px-1">{label}</span>
                </div>
              ))}
            </div>
          </div>

          {workingDays.map((day) => {
            const dayNum = parseInt(day.date.split("-")[2]);
            const dowLabel = new Date(day.date).toLocaleDateString("it-IT", { weekday: "short" });
            const isToday = day.date === todayRome();
            const blocks = resolveBlocks(day);

            return (
              <div
                key={day.date}
                className={`flex-1 border-r border-surface-container-low ${isToday ? "bg-primary/5" : ""}`}
                style={{ minWidth: 80 }}
              >
                <div className={`flex h-10 items-center justify-center border-b border-outline-variant/40 text-xs font-medium ${isToday ? "text-primary" : "text-on-surface-variant"}`}>
                  <span className="capitalize">{dowLabel}</span>
                  <span className={`ml-1 border-b-2 px-1 tabular-nums ${isToday ? "border-primary text-primary" : "border-transparent"}`}>
                    {dayNum}
                  </span>
                </div>

                <div className="relative" style={{ height: TIMELINE_HEIGHT }}>
                  {TIME_LABELS.map((_, i) => (
                    <div
                      key={i}
                      className={`absolute left-0 right-0 border-b ${i % 2 === 1 ? "border-surface-container" : "border-surface-container-low"}`}
                      style={{ top: i * SLOT_HEIGHT, height: SLOT_HEIGHT }}
                    />
                  ))}

                  {blocks.map((block, bi) => {
                    const clampedStart = Math.max(block.startMin, DAY_START);
                    const clampedEnd = Math.min(block.endMin, DAY_END);
                    const topPx = ((clampedStart - DAY_START) / DAY_SPAN) * TIMELINE_HEIGHT;
                    const heightPx = Math.max(14, ((clampedEnd - clampedStart) / DAY_SPAN) * TIMELINE_HEIGHT);
                    const isPending = block.status === "PENDING";
                    const isPredictor = block.source === "PREDICTOR";
                    const blockColor = isPredictor
                      ? block.confirmedAt ? PREDICTOR_STYLES.confirmed : PREDICTOR_STYLES.unconfirmed
                      : TYPE_COLORS[block.type] ?? "bg-surface-container-low text-on-surface";

                    const overlapping = blocks.filter((b, j) =>
                      j !== bi && b.startMin < block.endMin && b.endMin > block.startMin
                    );
                    const colCount = overlapping.length + 1;
                    const colIndex = blocks.filter((b, j) =>
                      j < bi && b.startMin < block.endMin && b.endMin > block.startMin
                    ).length;

                    const leftPct = (colIndex / colCount) * 100;
                    const widthPct = (1 / colCount) * 100;

                    return (
                      <div
                        key={bi}
                        aria-label={`${block.employeeName}, ${block.typeLabel}${isPredictor ? (block.confirmedAt ? " (predittore, confermato)" : " (predittore, da confermare)") : ""}`}
                        className={`absolute overflow-hidden rounded-sm px-1 py-0.5 text-[11px] font-medium leading-tight ${blockColor} ${isPending ? "opacity-70 ring-1 ring-inset ring-warning/50" : ""}`}
                        style={{
                          top: topPx,
                          height: heightPx,
                          left: `${leftPct + 1}%`,
                          width: `${widthPct - 2}%`,
                        }}
                        title={`${block.employeeName}, ${block.typeLabel}`}
                      >
                        <span className="block truncate">{getShortName(block.employeeName, allNames)}</span>
                        {heightPx > 30 && <span className="block truncate opacity-75">{block.typeLabel}</span>}
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      <div className="flex flex-wrap gap-x-4 gap-y-2 border-t border-outline-variant/40 px-4 py-3">
        {[
          { label: "Ferie", color: TYPE_COLORS.VACATION },
          { label: "ROL", color: TYPE_COLORS.ROL },
          { label: "Malattia", color: TYPE_COLORS.SICK },
          { label: "Altro", color: TYPE_COLORS.BEREAVEMENT },
          { label: "Predittore (proposta)", color: PREDICTOR_STYLES.unconfirmed },
          { label: "Predittore confermato", color: PREDICTOR_STYLES.confirmed },
        ].map((item) => (
          <span key={item.label} className={`inline-flex items-center rounded-sm px-2 py-1 text-xs font-medium ${item.color}`}>
            {item.label}
          </span>
        ))}
      </div>
    </section>
  );
}
