"use client";

import { useMemo, useState } from "react";
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ReferenceLine,
  ResponsiveContainer,
} from "recharts";
import type { MonteTrend } from "@/types/dashboard";

const PALETTE = [
  "var(--color-primary)",
  "var(--color-error)",
  "var(--color-success)",
  "var(--color-warning)",
  "var(--color-tertiary)",
  "var(--color-secondary)",
  "var(--color-primary-container)",
  "var(--color-tertiary-container)",
  "var(--color-on-surface-variant)",
  "var(--color-outline)",
  "var(--color-on-error-container)",
  "var(--color-ink-2)",
];
const TOTAL_KEY = "Totale azienda";

export function MonteTrendChart({
  data,
  title = "Andamento monte ferie/permessi",
  height = 320,
}: {
  data: MonteTrend;
  title?: string;
  height?: number;
}) {
  const [hidden, setHidden] = useState<Set<string>>(() => new Set(data.series.map((s) => s.name)));

  const rows = useMemo(
    () =>
      data.months.map((mese, i) => {
        const row: Record<string, number | string | null> = { mese };
        for (const s of data.series) row[s.name] = s.points[i];
        row[TOTAL_KEY] = data.total[i] ?? null;
        return row;
      }),
    [data],
  );

  const toggle = (name: string) =>
    setHidden((prev) => {
      const next = new Set(prev);
      if (next.has(name)) next.delete(name);
      else next.add(name);
      return next;
    });
  const onlyTotal = () => setHidden(new Set(data.series.map((s) => s.name)));
  const showAll = () => setHidden(new Set());
  const totalHidden = hidden.has(TOTAL_KEY);

  return (
    <section aria-labelledby="monte-trend-title" className="min-w-0">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 id="monte-trend-title" className="font-display text-xl font-semibold tracking-display text-ink">{title}</h2>
        <div className="flex items-center gap-1 text-sm">
          <button
            type="button"
            onClick={onlyTotal}
            className="min-h-11 rounded-card px-3 font-medium text-ink-2 transition-colors duration-150 hover:bg-paper-2 hover:text-ink active:bg-paper-3 focus-visible:outline-focus motion-reduce:transition-none"
          >
            Solo totale
          </button>
          <button
            type="button"
            onClick={showAll}
            className="min-h-11 rounded-card px-3 font-medium text-ink-2 transition-colors duration-150 hover:bg-paper-2 hover:text-ink active:bg-paper-3 focus-visible:outline-focus motion-reduce:transition-none"
          >
            Tutti
          </button>
        </div>
      </div>

      {data.months.length === 0 ? (
        <p className="mt-4 flex h-48 items-center justify-center border-y border-rule text-sm text-muted">
          Nessun dato disponibile
        </p>
      ) : (
        <>
          <div aria-label="Grafico andamento mensile del monte ferie e permessi in giorni" className="mt-4 border-t border-rule pt-4 tabular-nums">
            <ResponsiveContainer width="100%" height={height}>
              <LineChart data={rows} margin={{ top: 4, right: 8, bottom: 0, left: -12 }}>
                <CartesianGrid vertical={false} stroke="var(--color-rule)" />
                <XAxis
                  dataKey="mese"
                  tick={{ fontSize: 12, fill: "var(--color-muted)" }}
                  axisLine={false}
                  tickLine={false}
                />
                <YAxis
                  tick={{ fontSize: 12, fill: "var(--color-muted)" }}
                  axisLine={false}
                  tickLine={false}
                  width={44}
                  label={{ value: "giorni", angle: -90, position: "insideLeft", style: { fontSize: 11, fill: "var(--color-muted)" } }}
                />
                <Tooltip
                  contentStyle={{
                    borderRadius: 8,
                    border: "1px solid var(--color-rule)",
                    background: "var(--color-paper)",
                    color: "var(--color-ink)",
                    fontSize: 12,
                  }}
                  formatter={(value, name) => [`${value} gg`, name]}
                />
                {data.currentMonthLabel && (
                  <ReferenceLine
                    x={data.currentMonthLabel}
                    stroke="var(--color-muted)"
                    strokeDasharray="4 3"
                    label={{ value: "oggi", position: "top", fontSize: 11, fill: "var(--color-muted)" }}
                  />
                )}
                {!totalHidden && (
                  <Line
                    type="monotone"
                    dataKey={TOTAL_KEY}
                    stroke="var(--color-primary)"
                    strokeWidth={2.5}
                    dot={false}
                    connectNulls
                    isAnimationActive={false}
                  />
                )}
                {data.series.map((s, idx) =>
                  hidden.has(s.name) ? null : (
                    <Line
                      key={s.employeeId}
                      type="monotone"
                      dataKey={s.name}
                      stroke={PALETTE[idx % PALETTE.length]}
                      strokeWidth={1.5}
                      dot={false}
                      connectNulls={false}
                      isAnimationActive={false}
                    />
                  ),
                )}
              </LineChart>
            </ResponsiveContainer>
          </div>

          <div className="mt-3 flex flex-wrap gap-1.5" aria-label="Serie del grafico">
            <FilterChip
              label={TOTAL_KEY}
              color="var(--color-primary)"
              active={!totalHidden}
              onClick={() => toggle(TOTAL_KEY)}
            />
            {data.series.map((s, idx) => (
              <FilterChip
                key={s.employeeId}
                label={s.name}
                color={PALETTE[idx % PALETTE.length]}
                active={!hidden.has(s.name)}
                onClick={() => toggle(s.name)}
              />
            ))}
          </div>
        </>
      )}
    </section>
  );
}

function FilterChip({
  label,
  color,
  active,
  onClick,
}: {
  label: string;
  color: string;
  active: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      aria-pressed={active}
      onClick={onClick}
      className={`inline-flex min-h-11 items-center gap-2 rounded-card border px-3 text-sm font-medium transition-colors duration-150 focus-visible:outline-focus motion-reduce:transition-none ${
        active
          ? "border-rule bg-paper-2 text-ink hover:bg-paper-3"
          : "border-transparent text-muted line-through hover:bg-paper-2 hover:text-ink"
      }`}
    >
      <span
        className="inline-block h-0.5 w-4 shrink-0"
        style={{ backgroundColor: active ? color : "var(--color-rule)" }}
        aria-hidden="true"
      />
      {label}
    </button>
  );
}
