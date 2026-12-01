"use client";

import type { DashboardPeriod } from "@/types/dashboard";

const PERIODS: { value: DashboardPeriod; label: string }[] = [
  { value: "today", label: "Oggi" },
  { value: "month", label: "Mese" },
  { value: "quarter", label: "Trimestre" },
];

export function DashboardPeriodFilter({
  value,
  onChange,
}: {
  value: DashboardPeriod;
  onChange: (p: DashboardPeriod) => void;
}) {
  return (
    <div role="group" aria-label="Periodo dashboard" className="flex border-b border-rule">
      {PERIODS.map((p) => (
        <button
          key={p.value}
          type="button"
          aria-pressed={value === p.value}
          onClick={() => onChange(p.value)}
          className={`-mb-px min-h-11 whitespace-nowrap border-b-2 px-3 text-sm font-medium transition-colors duration-150 ease-out hover:text-ink active:bg-paper-2 focus-visible:outline-focus motion-reduce:transition-none ${
            value === p.value
              ? "border-accent text-ink"
              : "border-transparent text-ink-2"
          }`}
        >
          {p.label}
        </button>
      ))}
    </div>
  );
}
