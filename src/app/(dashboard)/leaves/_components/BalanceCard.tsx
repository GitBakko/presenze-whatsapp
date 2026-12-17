"use client";

import { X } from "lucide-react";
import type { LeaveBalance } from "./types";
import { LeaveBalanceKpis } from "./LeaveBalanceKpis";

export function BalanceMini({
  label,
  value,
  sub,
  adjust,
  negative,
  color,
}: {
  label: string;
  value: string;
  sub: string;
  adjust?: number;
  negative?: boolean;
  color: "blue" | "amber" | "red" | "teal";
}) {
  const colorMap: Record<string, string> = {
    blue: "text-primary",
    amber: "text-warning",
    red: "text-error",
    teal: "text-success",
  };
  return (
    <div className="min-w-0 border-t border-outline-variant/40 py-3">
      <p className="text-xs font-medium text-on-surface-variant">{label}</p>
      <p className={`mt-1 text-lg font-semibold tabular-nums ${negative ? "text-error" : colorMap[color]}`}>
        {value}
      </p>
      <p className="mt-1 text-xs leading-5 text-on-surface-variant">{sub}</p>
      {adjust !== undefined && adjust !== 0 && (
        <p className="mt-1 text-xs font-medium text-tertiary">
          Rettifica: {adjust > 0 ? "+" : ""}{adjust}
        </p>
      )}
    </div>
  );
}

const BALANCE_ITEM_COLORS: Record<string, string> = {
  blue: "text-primary",
  amber: "text-warning",
  red: "text-error",
  teal: "text-success",
};

function BalanceItem({ label, value, sub, color, numericValue }: { label: string; value: string; sub: string; color: string; numericValue?: number }) {
  const isNegative = numericValue !== undefined && numericValue < 0;
  const text = isNegative ? "text-error" : (BALANCE_ITEM_COLORS[color] ?? "text-on-surface");
  return (
    <div className="min-w-0 border-t border-outline-variant/40 py-4 sm:px-4 sm:first:pl-0">
      <dt className="text-xs font-medium text-on-surface-variant">{label}</dt>
      <dd className={`mt-2 text-xl font-semibold tabular-nums ${text}`}>{value}</dd>
      <dd className="mt-2 text-xs leading-5 text-on-surface-variant">{sub}</dd>
    </div>
  );
}

export function BalanceCard({ balance, employeeName, onClose }: { balance: LeaveBalance; employeeName: string; onClose: () => void }) {
  return (
    <section aria-labelledby="employee-balance-title" className="border-y border-outline-variant/60 bg-surface-container-lowest">
      <div className="flex items-center justify-between gap-4 px-1 py-2 sm:px-4">
        <h2 id="employee-balance-title" className="font-display text-lg font-semibold text-on-surface">
          Saldo {balance.year}, {employeeName}
        </h2>
        <button type="button" onClick={onClose} aria-label="Chiudi saldo" className="inline-flex min-h-11 min-w-11 shrink-0 items-center justify-center rounded-lg text-on-surface-variant transition-colors hover:bg-surface-container-low hover:text-on-surface active:bg-surface-container">
          <X className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" />
        </button>
      </div>
      <div className="border-t border-outline-variant/40 px-1 py-4 sm:px-4">
        <LeaveBalanceKpis balance={balance} />
      </div>
      <dl className="grid grid-cols-2 gap-x-4 border-t border-outline-variant/40 px-1 pb-2 sm:px-4">
        <BalanceItem label="Malattia" value={`${balance.sickDays} gg`} sub="Nessun limite annuale" color="red" />
        <BalanceItem label="Contratto" value={balance.contractType === "FULL_TIME" ? "Full-time" : "Part-time"} sub={`${balance.weeklyHours} h/settimana`} color="teal" />
      </dl>
    </section>
  );
}
