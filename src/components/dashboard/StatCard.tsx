"use client";

import { TrendingUp, TrendingDown, Minus } from "lucide-react";
import type { StatCardProps } from "@/types/dashboard";

const COLOR_MAP = {
  green: { text: "text-success", bar: "bg-success" },
  blue: { text: "text-on-primary-container", bar: "bg-primary" },
  amber: { text: "text-warning", bar: "bg-warning" },
  red: { text: "text-on-error-container", bar: "bg-error" },
  gray: { text: "text-on-surface-variant", bar: "bg-outline-variant" },
};

export function StatCard({
  label,
  value,
  delta,
  deltaInverted = false,
  color,
  barPercent,
}: StatCardProps) {
  const c = COLOR_MAP[color];

  const isPositive = delta > 0;
  const isNegative = delta < 0;
  const isGood = deltaInverted ? isNegative : isPositive;
  const isBad = deltaInverted ? isPositive : isNegative;

  const deltaColor = isGood ? "text-success" : isBad ? "text-error" : "text-on-surface-variant";
  const DeltaIcon = isPositive ? TrendingUp : isNegative ? TrendingDown : Minus;

  return (
    <div className="relative overflow-hidden rounded-xl border border-outline-variant/30 bg-surface-container-lowest p-5 shadow-card">
      <p className="text-xs font-medium text-on-surface-variant">{label}</p>
      <p className={`mt-1 text-2xl font-semibold tabular-nums ${c.text}`}>{value}</p>
      <div className={`mt-1 flex flex-wrap items-center gap-1 text-xs font-medium ${deltaColor}`}>
        <DeltaIcon className="h-3.5 w-3.5" aria-hidden="true" />
        {delta !== 0 ? (
          <>
            <span className="tabular-nums">
              {delta > 0 ? "+" : ""}
              {delta}
            </span>
            <span className="text-on-surface-variant">vs prec.</span>
          </>
        ) : (
          <span className="text-on-surface-variant">invariato vs prec.</span>
        )}
      </div>
      {barPercent !== undefined && (
        <div className="absolute bottom-0 left-0 h-[3px] w-full bg-surface-container">
          <div
            className={`h-full ${c.bar}`}
            style={{ width: `${Math.min(100, Math.max(0, barPercent))}%` }}
          />
        </div>
      )}
    </div>
  );
}
