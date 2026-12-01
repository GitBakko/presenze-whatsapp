"use client";

import {
  PieChart,
  Pie,
  Cell,
  ResponsiveContainer,
  Tooltip,
} from "recharts";
import type { AssenzaChartPoint } from "@/types/dashboard";

export function AssenzeChart({ data }: { data: AssenzaChartPoint[] }) {
  const totalGiorni = data.reduce((s, d) => s + d.giorni, 0);

  return (
    <section className="min-w-0 border-t border-rule pt-4" aria-labelledby="absence-chart-title">
      <h3 id="absence-chart-title" className="font-display text-base font-semibold text-ink">
        Assenze per tipologia
      </h3>
      {data.length === 0 || totalGiorni === 0 ? (
        <p className="flex h-64 items-center justify-center text-sm text-muted">Nessuna assenza nel periodo</p>
      ) : (
        <>
          <div aria-label="Grafico assenze per tipologia" className="relative mt-3">
            <ResponsiveContainer width="100%" height={220}>
              <PieChart>
                <Pie
                  data={data}
                  dataKey="giorni"
                  nameKey="tipo"
                  cx="50%"
                  cy="50%"
                  innerRadius="58%"
                  outerRadius="82%"
                  paddingAngle={2}
                  strokeWidth={0}
                >
                  {data.map((d) => (
                    <Cell key={d.tipo} fill={d.colore} />
                  ))}
                </Pie>
                <Tooltip
                  contentStyle={{
                    borderRadius: 8,
                    border: "1px solid var(--color-rule)",
                    background: "var(--color-paper)",
                    color: "var(--color-ink)",
                    fontSize: 12,
                  }}
                  formatter={(value, name) => [`${value} gg`, String(name)]}
                />
              </PieChart>
            </ResponsiveContainer>
            <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
              <div className="text-center">
                <p className="font-display text-2xl font-semibold tabular-nums text-ink">{totalGiorni}</p>
                <p className="text-xs text-muted">giorni</p>
              </div>
            </div>
          </div>
          <ul className="mt-3 border-t border-rule">
            {data.map((d) => (
              <li key={d.tipo} className="flex items-center justify-between gap-4 border-b border-rule py-2.5 text-sm">
                <span className="flex min-w-0 items-center gap-2 text-ink-2">
                  <span
                    className="inline-block h-2 w-4 shrink-0"
                    style={{ backgroundColor: d.colore }}
                    aria-hidden="true"
                  />
                  <span className="break-words">{d.tipo}</span>
                </span>
                <span className="tabular-nums text-ink">{d.giorni} gg</span>
              </li>
            ))}
          </ul>
        </>
      )}
    </section>
  );
}
