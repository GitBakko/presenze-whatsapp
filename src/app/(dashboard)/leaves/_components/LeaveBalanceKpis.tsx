import { formatHoursAsDaysAndHours } from "@/lib/leaves/format";

export interface LeaveBalanceKpiData {
  dailyHours: number;
  vacationRemaining: number;
  rolRemaining: number;
  vacationToAccrue: number;
  rolToAccrue: number;
  vacationFutureHuman?: number;
  vacationFuturePredictor?: number;
  rolFutureHuman?: number;
  rolFuturePredictor?: number;
}

export function LeaveBalanceKpis({ balance }: { balance: LeaveBalanceKpiData }) {
  const futureDays = (balance.vacationFutureHuman ?? 0) + (balance.vacationFuturePredictor ?? 0);
  const futureHours = (balance.rolFutureHuman ?? 0) + (balance.rolFuturePredictor ?? 0);
  const toHours = (days: number, hours: number) => days * balance.dailyHours + hours;
  const items = [
    { label: "Residuo ferie e permessi", value: formatHoursAsDaysAndHours(toHours(balance.vacationRemaining, balance.rolRemaining), balance.dailyHours) },
    { label: "Ferie e permessi futuri", value: formatHoursAsDaysAndHours(toHours(futureDays, futureHours), balance.dailyHours) },
    { label: "Ancora da maturare nell’anno", value: formatHoursAsDaysAndHours(toHours(balance.vacationToAccrue, balance.rolToAccrue), balance.dailyHours) },
  ];

  return (
    <div className="grid gap-3 sm:grid-cols-3">
      {items.map((item, index) => (
        <div key={item.label} className={`min-w-0 rounded-xl border border-primary/20 p-4 ${index === 0 ? "bg-primary-fixed/40" : "bg-primary-fixed/15"}`}>
          <p className="text-xs font-medium text-on-surface-variant">{item.label}</p>
          <p className="mt-2 break-words text-lg font-semibold tabular-nums text-primary xl:text-xl">{item.value}</p>
        </div>
      ))}
    </div>
  );
}
