"use client";

import Image from "next/image";
import Link from "next/link";
import { AlertTriangle } from "lucide-react";
import type { EmployeeTodayStatus, EmployeeStatus } from "@/types/dashboard";
import { getInitials } from "@/lib/avatar-utils";

const STATUS_STYLE: Record<EmployeeStatus, { className: string; label: string }> = {
  present: { className: "text-success", label: "Presente" },
  late: { className: "text-warning", label: "In ritardo" },
  absent: { className: "text-error", label: "Assente" },
  sick: { className: "text-error", label: "Malattia" },
  vacation: { className: "text-ink-2", label: "Ferie" },
  nonWorking: { className: "text-accent", label: "Non lavorativo" },
};

export function EmployeeStatusList({
  employees,
}: {
  employees: EmployeeTodayStatus[];
}) {
  const shown = employees.slice(0, 12);
  const remaining = employees.length - shown.length;

  return (
    <section aria-labelledby="employee-status-title">
      <div className="flex items-center justify-between gap-4">
        <h2 id="employee-status-title" className="font-display text-xl font-semibold tracking-display text-ink">
          Dipendenti, stato oggi
        </h2>
        <Link
          href="/employees"
          className="inline-flex min-h-11 shrink-0 items-center text-sm font-medium text-accent underline-offset-4 hover:underline active:text-ink focus-visible:outline-focus"
        >
          {remaining > 0 ? `+${remaining} altri` : "Vedi tutti"}
        </Link>
      </div>
      <ul className="mt-3 border-t border-rule">
        {shown.map((emp) => {
          const statusInfo = STATUS_STYLE[emp.status];

          return (
            <li
              key={emp.id}
              className="grid gap-2 border-b border-rule py-3 sm:grid-cols-[minmax(0,1.4fr)_minmax(7rem,0.6fr)_minmax(8rem,0.7fr)] sm:items-center sm:gap-4"
            >
              <div className="flex min-w-0 items-center gap-3">
                {emp.avatarUrl ? (
                  <Image
                    src={emp.avatarUrl}
                    alt=""
                    width={32}
                    height={32}
                    className="h-8 w-8 shrink-0 rounded-full object-cover"
                  />
                ) : (
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-paper-2 text-xs font-semibold text-ink-2">
                    {getInitials(emp.name)}
                  </span>
                )}
                <span className="min-w-0 break-words text-sm font-medium text-ink">{emp.name}</span>
              </div>
              <span className={`text-sm font-medium ${statusInfo.className}`}>{statusInfo.label}</span>
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-ink-2 sm:justify-end">
                <span className="tabular-nums">
                  {emp.label ? emp.label : emp.entryTime ? `Entrata ${emp.entryTime}` : "Non timbrato"}
                </span>
                {emp.delayMinutes > 15 && (
                  <span className="inline-flex items-center gap-1 text-xs font-medium text-warning">
                    <AlertTriangle className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" />
                    +{emp.delayMinutes}&apos;
                  </span>
                )}
              </div>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
