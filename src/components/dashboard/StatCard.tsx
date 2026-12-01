"use client";

import { TrendingUp, TrendingDown, Minus } from "lucide-react";
import type { StatCardProps } from "@/types/dashboard";

export function StatCard({
  label,
  value,
  delta,
  deltaInverted = false,
}: StatCardProps) {
  const isPositive = delta > 0;
  const isNegative = delta < 0;
  const isGood = deltaInverted ? isNegative : isPositive;
  const isBad = deltaInverted ? isPositive : isNegative;
  const deltaColor = isGood ? "text-success" : isBad ? "text-error" : "text-muted";
  const DeltaIcon = isPositive ? TrendingUp : isNegative ? TrendingDown : Minus;

  return (
    <div className="grid grid-cols-[minmax(0,1fr)_auto] gap-x-4 gap-y-1 border-t border-rule py-4 last:border-b sm:grid-cols-[minmax(0,1fr)_8rem_12rem] sm:items-center">
      <dt className="min-w-0 text-sm font-medium text-ink-2">{label}</dt>
      <dd className="text-right font-display text-xl font-semibold tabular-nums text-ink">
        {value}
      </dd>
      <dd className={`col-span-2 flex items-center gap-1.5 text-xs font-medium sm:col-span-1 sm:justify-end ${deltaColor}`}>
        <DeltaIcon className="h-4 w-4 shrink-0" strokeWidth={1.5} aria-hidden="true" />
        {delta !== 0 ? (
          <>
            <span className="tabular-nums">
              {delta > 0 ? "+" : ""}
              {delta}
            </span>
            <span className="text-muted">vs prec.</span>
          </>
        ) : (
          <span className="text-muted">invariato vs prec.</span>
        )}
      </dd>
    </div>
  );
}
