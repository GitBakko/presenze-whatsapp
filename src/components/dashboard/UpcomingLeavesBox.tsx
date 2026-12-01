import { formatLeaveDetail } from "@/lib/leave-format";
import { LEAVE_TYPES } from "@/lib/leaves/balance";
import type { LeaveListItem } from "@/types/dashboard";

const agendaDate = new Intl.DateTimeFormat("it-IT", {
  weekday: "short",
  day: "2-digit",
  month: "short",
  timeZone: "UTC",
});

function leaveKind(type: string): string {
  if (["VACATION", "VACATION_HALF_AM", "VACATION_HALF_PM"].includes(type)) return "text-accent";
  if (type === "SICK") return "text-warning";
  return "text-ink-2";
}

export function UpcomingLeavesBox({ leaves, today }: { leaves: LeaveListItem[]; today: string }) {
  return (
    <section aria-labelledby="upcoming-leaves-title">
      <div className="flex min-h-8 items-center justify-between gap-4">
        <h3 id="upcoming-leaves-title" className="font-display text-base font-semibold text-ink">
          Ferie & permessi prossimi 14 giorni
        </h3>
        <span className="text-sm tabular-nums text-muted">{leaves.length}</span>
      </div>
      {leaves.length === 0 ? (
        <p className="mt-3 border-y border-rule py-5 text-sm text-muted">Nessuna assenza pianificata</p>
      ) : (
        <ol className="mt-3 border-t border-rule">
          {leaves.map((l) => (
            <li
              key={`${l.employeeId}-${l.type}-${l.startDate}`}
              className="grid grid-cols-[4.5rem_minmax(0,1fr)] gap-x-4 gap-y-1 border-b border-rule py-4"
            >
              <time dateTime={l.startDate} className="text-sm capitalize text-muted">
                {agendaDate.format(new Date(`${l.startDate}T00:00:00Z`))}
              </time>
              <span className="min-w-0 break-words text-sm font-medium text-ink">{l.employeeName}</span>
              <span className={`col-start-2 text-sm ${leaveKind(l.type)}`}>
                {(LEAVE_TYPES as Record<string, { label: string }>)[l.type]?.label ?? l.type}
              </span>
              <span className="col-start-2 text-sm text-ink-2">
                {formatLeaveDetail(l, "upcoming", today)}
              </span>
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}
