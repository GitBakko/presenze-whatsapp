"use client";

import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  Cell,
  LabelList,
} from "recharts";
import type { EmployeeMetricPoint } from "@/types/dashboard";
import { getShortName } from "@/lib/avatar-utils";

function formatMinutes(min: number): string {
  if (min === 0) return "0m";
  const h = Math.floor(min / 60);
  const m = min % 60;
  if (h === 0) return `${m}m`;
  if (m === 0) return `${h}h`;
  return `${h}h e ${m}m`;
}

export function EmployeeMetricChart({
  title,
  data,
  color,
  emptyMessage,
}: {
  title: string;
  data: EmployeeMetricPoint[];
  color: string;
  emptyMessage: string;
}) {
  const allNames = data.map((d) => d.employeeName);
  const chartData = data.map((d) => ({
    name: getShortName(d.employeeName, allNames),
    fullName: d.employeeName,
    total: d.totalMinutes,
    avg: d.avgMinutes,
    days: d.days,
    label: formatMinutes(d.totalMinutes),
    avgLabel: formatMinutes(d.avgMinutes),
  }));
  const chartHeight = Math.max(160, chartData.length * 40 + 40);
  const headingId = title === "Ritardo per dipendente" ? "delay-by-employee-title" : "overtime-by-employee-title";

  return (
    <section className="min-w-0 border-t border-rule pt-4" aria-labelledby={headingId}>
      <h3 id={headingId} className="font-display text-base font-semibold text-ink">{title}</h3>
      {data.length === 0 ? (
        <p className="flex h-40 items-center justify-center text-sm text-muted">{emptyMessage}</p>
      ) : (
        <div className="mt-4 tabular-nums">
          <ResponsiveContainer width="100%" height={chartHeight}>
            <BarChart
              data={chartData}
              layout="vertical"
              margin={{ left: 0, right: 80, top: 0, bottom: 0 }}
              barSize={16}
            >
              <XAxis
                type="number"
                tick={{ fontSize: 11, fill: "var(--color-muted)" }}
                axisLine={false}
                tickLine={false}
                tickFormatter={(v) => formatMinutes(v)}
              />
              <YAxis
                type="category"
                dataKey="name"
                tick={{ fontSize: 12, fill: "var(--color-ink-2)" }}
                axisLine={false}
                tickLine={false}
                width={76}
              />
              <Tooltip
                contentStyle={{
                  borderRadius: 8,
                  border: "1px solid var(--color-rule)",
                  background: "var(--color-paper)",
                  color: "var(--color-ink)",
                  fontSize: 12,
                }}
                // eslint-disable-next-line @typescript-eslint/no-explicit-any
                formatter={(_value: any, _name: any, props: any) => {
                  const d = props.payload;
                  return [
                    `Totale: ${d.label} (${d.days} gg), media: ${d.avgLabel}/gg`,
                    d.fullName,
                  ];
                }}
              />
              <Bar dataKey="total" radius={[0, 2, 2, 0]}>
                {chartData.map((d) => (
                  <Cell key={d.fullName} fill={color} />
                ))}
                <LabelList
                  dataKey="avgLabel"
                  position="right"
                  style={{ fontSize: 11, fill: "var(--color-muted)" }}
                  formatter={(v: unknown) => `media ${v}`}
                />
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
      )}
    </section>
  );
}
