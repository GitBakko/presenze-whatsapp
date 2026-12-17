export interface LeaveRequest {
  id: string;
  employeeId: string;
  employeeName: string;
  type: string;
  typeLabel: string;
  startDate: string;
  endDate: string;
  hours: number | null;
  timeSlots: { from: string; to: string }[] | null;
  sickProtocol: string | null;
  notes: string | null;
  status: string;
  source: string;
  confirmedAt: string | null;
  createdAt: string;
  approvedBy: string | null;
  approvedAt: string | null;
  version: number;
}

export interface CalendarEvent {
  id: string;
  employeeId: string;
  employeeName: string;
  type: string;
  typeLabel: string;
  status: string;
  hours: number | null;
  startDate: string;
  endDate: string;
  timeSlots: { from: string; to: string }[] | null;
  sickProtocol: string | null;
  notes: string | null;
  source: string;
  confirmedAt: string | null;
  approvedBy: string | null;
  approvedAt: string | null;
  createdAt: string;
  version: number;
}

export interface CalendarDay {
  date: string;
  events: CalendarEvent[];
}

export interface Employee {
  id: string;
  name: string;
  displayName: string | null;
}

export interface LeaveBalance {
  year: number;
  vacationAccrued: number;
  vacationAccrualAdjust?: number;
  vacationUsed: number;
  vacationUsedPast?: number;
  vacationFutureHuman?: number;
  vacationFuturePredictor?: number;
  vacationCarryOver: number;
  vacationRemaining: number;
  vacationToAccrue: number;
  rolAccrued: number;
  rolAccrualAdjust?: number;
  rolUsed: number;
  rolUsedPast?: number;
  rolFutureHuman?: number;
  rolFuturePredictor?: number;
  rolCarryOver: number;
  rolRemaining: number;
  rolToAccrue: number;
  sickDays: number;
  weeklyHours: number;
  dailyHours: number;
  contractType: string;
}

export interface ByEmployeeRequest {
  id: string;
  type: string;
  typeLabel: string;
  startDate: string;
  endDate: string;
  hours: number | null;
  status: string;
  source: string;
  confirmedAt: string | null;
  notes: string | null;
  createdAt: string;
}

export interface ByEmployeeCard {
  id: string;
  name: string;
  displayName: string;
  avatarUrl: string | null;
  balance: LeaveBalance | null;
  requests: ByEmployeeRequest[];
}

export const LEAVE_TYPE_OPTIONS = [
  { value: "VACATION", label: "Ferie (giornata intera)" },
  { value: "VACATION_HALF_AM", label: "Ferie (mattina)" },
  { value: "VACATION_HALF_PM", label: "Ferie (pomeriggio)" },
  { value: "ROL", label: "Permesso orario (ROL)" },
  { value: "SICK", label: "Malattia" },
  { value: "BEREAVEMENT", label: "Lutto" },
  { value: "MARRIAGE", label: "Matrimonio" },
  { value: "LAW_104", label: "L. 104" },
  { value: "MEDICAL_VISIT", label: "Visita medica" },
];

export const TYPE_COLORS: Record<string, string> = {
  VACATION: "bg-primary/10 text-primary",
  VACATION_HALF_AM: "bg-primary/5 text-primary",
  VACATION_HALF_PM: "bg-primary/5 text-primary",
  ROL: "bg-warning-container/45 text-warning",
  SICK: "bg-error-container/45 text-error",
  BEREAVEMENT: "bg-tertiary-container/15 text-tertiary",
  MARRIAGE: "bg-tertiary-container/15 text-tertiary",
  LAW_104: "bg-success-container/35 text-success",
  MEDICAL_VISIT: "bg-secondary-container/45 text-secondary",
};

export const STATUS_COLORS: Record<string, string> = {
  APPROVED: "bg-success-container/40 text-success",
  PENDING: "bg-warning-container/45 text-warning",
  REJECTED: "bg-error-container/45 text-error",
};

export const STATUS_LABELS: Record<string, string> = {
  APPROVED: "Approvata",
  PENDING: "In attesa",
  REJECTED: "Rifiutata",
};

export const SOURCE_LABELS: Record<string, string> = {
  MANAGER: "Manager",
  EXTERNAL_API: "API / Bot / Email",
  PREDICTOR: "Predittore",
};

/** Badge style for a leave row by source. Predictor uses the tertiary data color. */
export const SOURCE_BADGE: Record<string, string> = {
  MANAGER: "bg-surface-container-low text-on-surface-variant",
  EXTERNAL_API: "bg-surface-container-low text-on-surface-variant",
  PREDICTOR: "bg-tertiary-container/15 text-tertiary",
};

/**
 * Predictor days use a dashed tertiary outline for proposals and a solid
 * outline after HR confirmation, in calendars and the amortization plan.
 */
export const PREDICTOR_STYLES = {
  unconfirmed: "border border-dashed border-tertiary/60 bg-tertiary-container/10 text-tertiary",
  confirmed: "border border-tertiary/40 bg-tertiary-container/20 text-tertiary",
} as const;
