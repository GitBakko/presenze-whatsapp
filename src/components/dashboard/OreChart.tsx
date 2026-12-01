"use client";

import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Legend,
} from "recharts";
import type { OreChartPoint } from "@/types/dashboard";

export function OreChart({ data }: { data: OreChartPoint[] }) {
  return (
    <section className="min-w-0 border-t border-rule pt-4" aria-labelledby="hours-chart-title">
      <h3 id="hours-chart-title" className="font-display text-base font-semibold text-ink">
        Ore lavorate vs contratto
      </h3>
      {data.length === 0 ? (
        <p className="flex h-64 items-center justify-center text-sm text-muted">Nessun dato disponibile</p>
      ) : (
        <div aria-label="Grafico ore lavorate vs contratto mensile" className="mt-5 tabular-nums">
          <ResponsiveContainer width="100%" height={320}>
            <BarChart data={data} barGap={4} barCategoryGap="24%">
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
                width={40}
              />
              <Tooltip
                contentStyle={{
                  borderRadius: 8,
                  border: "1px solid var(--color-rule)",
                  background: "var(--color-paper)",
                  color: "var(--color-ink)",
                  fontSize: 12,
                }}
                formatter={(value, name) => [
                  `${value} h`,
                  name === "contratto" ? "Ore contratto" : "Ore lavorate",
                ]}
              />
              <Legend
                wrapperStyle={{ fontSize: 12 }}
                formatter={(v: string) => v === "contratto" ? "Contratto" : "Lavorate"}
              />
              <Bar dataKey="contratto" fill="var(--color-outline-variant)" radius={[2, 2, 0, 0]} />
              <Bar dataKey="lavorate" fill="var(--color-primary-container)" radius={[2, 2, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      )}
    </section>
  );
}
