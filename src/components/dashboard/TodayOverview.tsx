"use client";

import { Users, UserX, AlertTriangle } from "lucide-react";
import type { DashboardStatsResponse } from "@/types/dashboard";

export function TodayOverview({ data }: { data: DashboardStatsResponse["today"] }) {
  const cards = [
    {
      label: "Presenti oggi",
      value: data.presenti,
      sub: `su ${data.totalEmployees} dipendenti${data.ferie ? ` · ${data.ferie} in ferie` : ""}${data.malattia ? ` · ${data.malattia} malattia` : ""}`,
      color: "border-y-outline-variant/30 border-r-outline-variant/30 border-l-success bg-surface-container-lowest",
      textColor: "text-success",
      icon: Users,
      iconColor: "text-success",
    },
    {
      label: "Assenti",
      value: data.assenti,
      sub: "senza giustificazione",
      color: "border-y-outline-variant/30 border-r-outline-variant/30 border-l-error bg-surface-container-lowest",
      textColor: "text-on-error-container",
      icon: UserX,
      iconColor: "text-error",
    },
    {
      label: "Anomalie da verificare",
      value: data.anomalieAperte,
      sub: "dai giorni precedenti",
      color: "border-y-outline-variant/30 border-r-outline-variant/30 border-l-warning bg-surface-container-lowest",
      textColor: "text-warning",
      icon: AlertTriangle,
      iconColor: "text-warning",
    },
  ];

  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
      {cards.map((c) => (
        <div key={c.label} className={`rounded-xl border-y border-r border-l-4 ${c.color} p-5`}>
          <div className="flex items-center justify-between">
            <p className="text-xs font-medium text-on-surface-variant">{c.label}</p>
            <c.icon className={`h-5 w-5 ${c.iconColor}`} aria-hidden="true" />
          </div>
          <p className={`mt-2 text-3xl font-semibold tabular-nums ${c.textColor}`}>{c.value}</p>
          <p className="mt-1 text-xs text-on-surface-variant">{c.sub}</p>
        </div>
      ))}
    </div>
  );
}
