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
    <div role="group" aria-label="Periodo dashboard" className="flex gap-1 rounded-lg bg-surface-container-high p-1">
      {PERIODS.map((p) => (
        <button
          key={p.value}
          type="button"
          aria-pressed={value === p.value}
          onClick={() => onChange(p.value)}
          className={`min-h-11 rounded-md px-3 py-2 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40 ${
            value === p.value
              ? "bg-surface-container-lowest text-primary shadow-sm"
              : "text-on-surface-variant hover:bg-surface-container hover:text-on-surface"
          }`}
        >
          {p.label}
        </button>
      ))}
    </div>
  );
}
