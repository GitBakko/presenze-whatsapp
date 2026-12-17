"use client";

import { useEffect, useState, useCallback, useMemo } from "react";
import { useSession } from "next-auth/react";
import { toast } from "sonner";
import Link from "next/link";
import {
  Hourglass, Plus, Calendar, List, Users, CalendarClock, CalendarCheck,
} from "lucide-react";
import { PageTitle } from "@/components/PageTitle";
import { useConfirm, useConfirmWithPrompt } from "@/components/ConfirmProvider";
import { useNotificationsContext } from "@/components/NotificationsProvider";

import type { LeaveRequest, CalendarDay, Employee, LeaveBalance, ByEmployeeCard } from "./_components/types";
import { BalanceCard } from "./_components/BalanceCard";
import { CalendarView } from "./_components/CalendarView";
import { RequestsList } from "./_components/RequestsList";
import { ByEmployeeView } from "./_components/ByEmployeeView";
import { GanttCalendar } from "./_components/GanttCalendar";
import { CreateLeaveModal } from "./_components/CreateLeaveModal";
import { EditLeaveModal } from "./_components/EditLeaveModal";
import { MonteTrendChart } from "@/components/dashboard/MonteTrendChart";
import type { MonteTrend } from "@/lib/leaves/monte-trend";

type LoadStatus = "loading" | "ready" | "error";

export default function LeavesPage() {
  const confirm = useConfirm();
  const confirmWithPrompt = useConfirmWithPrompt();
  const { data: leavesSession } = useSession();
  const leavesRole = leavesSession?.user?.role ?? "EMPLOYEE";
  const isLeavesAdmin = leavesRole === "ADMIN";
  const [tab, setTab] = useState<"calendar" | "requests" | "byEmployee">("calendar");
  const [ganttMode, setGanttMode] = useState(false);
  const [calendarMonth, setCalendarMonth] = useState(() => {
    const now = new Date();
    return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
  });
  const [calendarDays, setCalendarDays] = useState<CalendarDay[]>([]);
  const [requests, setRequests] = useState<LeaveRequest[]>([]);
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [statusFilter, setStatusFilter] = useState("PENDING");
  const [showForm, setShowForm] = useState(false);
  const [loading, setLoading] = useState(false);
  const [selectedEmployee, setSelectedEmployee] = useState<string | null>(null);
  const [balance, setBalance] = useState<LeaveBalance | null>(null);
  const [byEmployee, setByEmployee] = useState<ByEmployeeCard[]>([]);
  const [byEmployeeLoading, setByEmployeeLoading] = useState(false);
  const [editingRequest, setEditingRequest] = useState<LeaveRequest | null>(null);
  const [monteTrend, setMonteTrend] = useState<MonteTrend | null>(null);
  const [calendarStatus, setCalendarStatus] = useState<LoadStatus>("loading");
  const [requestsStatus, setRequestsStatus] = useState<LoadStatus>("loading");

  // ── Fetch data ──

  const fetchCalendar = useCallback(async () => {
    setCalendarStatus("loading");
    try {
      const res = await fetch(`/api/leaves/calendar?month=${calendarMonth}`);
      if (!res.ok) throw new Error(`Errore ${res.status}`);
      const data = await res.json();
      setCalendarDays(data.calendar);
      setCalendarStatus("ready");
    } catch {
      setCalendarStatus("error");
    }
  }, [calendarMonth]);

  const fetchRequests = useCallback(async () => {
    setRequestsStatus("loading");
    const params = new URLSearchParams();
    if (statusFilter !== "ALL") params.set("status", statusFilter);
    try {
      const res = await fetch(`/api/leaves?${params}`);
      if (!res.ok) throw new Error(`Errore ${res.status}`);
      setRequests(await res.json());
      setRequestsStatus("ready");
    } catch {
      setRequestsStatus("error");
    }
  }, [statusFilter]);

  const fetchEmployees = useCallback(async () => {
    const res = await fetch("/api/employees");
    if (res.ok) {
      const data = await res.json();
      setEmployees(data.map((e: Employee & { displayName: string | null }) => ({
        id: e.id,
        name: e.displayName || e.name,
        displayName: e.displayName,
      })));
    }
  }, []);

  const fetchBalance = useCallback(async (empId: string) => {
    const res = await fetch(`/api/leaves/balance/${empId}`);
    if (res.ok) setBalance(await res.json());
    else setBalance(null);
  }, []);

  const fetchByEmployee = useCallback(async () => {
    setByEmployeeLoading(true);
    try {
      const res = await fetch("/api/leaves/by-employee");
      if (res.ok) {
        const data = await res.json();
        setByEmployee(data.employees);
      }
    } finally {
      setByEmployeeLoading(false);
    }
  }, []);

  const fetchMonteTrend = useCallback(async () => {
    const res = await fetch("/api/leaves/monte-trend");
    if (res.ok) setMonteTrend(await res.json());
  }, []);

  useEffect(() => { fetchCalendar(); }, [fetchCalendar]);
  useEffect(() => { fetchRequests(); }, [fetchRequests]);
  useEffect(() => { fetchEmployees(); }, [fetchEmployees]);
  useEffect(() => {
    if (tab === "byEmployee") fetchByEmployee();
  }, [tab, fetchByEmployee]);
  useEffect(() => {
    if (isLeavesAdmin) fetchMonteTrend();
  }, [isLeavesAdmin, fetchMonteTrend]);
  useEffect(() => {
    if (selectedEmployee) fetchBalance(selectedEmployee);
    else setBalance(null);
  }, [selectedEmployee, fetchBalance]);

  // Reattivo a eventi real-time su ferie/permessi: ricarica calendario,
  // lista richieste e — se aperta — la vista "Per dipendente". Riaggiorna
  // anche il bilancio ferie del dipendente selezionato se rilevante.
  const { lastEvent } = useNotificationsContext();
  useEffect(() => {
    if (!lastEvent) return;
    if (!lastEvent.action.startsWith("LEAVE_")) return;
    fetchCalendar();
    fetchRequests();
    if (tab === "byEmployee") fetchByEmployee();
    if (isLeavesAdmin) fetchMonteTrend();
    if (selectedEmployee && lastEvent.employeeId === selectedEmployee) {
      fetchBalance(selectedEmployee);
    }
  }, [lastEvent, fetchCalendar, fetchRequests, fetchByEmployee, tab, selectedEmployee, fetchBalance, isLeavesAdmin, fetchMonteTrend]);

  // ── Actions ──

  async function handleApprove(id: string) {
    const res = await fetch(`/api/leaves/${id}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status: "APPROVED" }),
    });
    if (res.ok) {
      toast.success("Richiesta approvata");
    } else {
      const err = await res.json().catch(() => ({}));
      toast.error(err.error || `Errore ${res.status}`);
    }
    fetchRequests();
    fetchCalendar();
  }

  async function handleReject(id: string) {
    const res = await fetch(`/api/leaves/${id}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status: "REJECTED" }),
    });
    if (res.ok) {
      toast.success("Richiesta rifiutata");
    } else {
      const err = await res.json().catch(() => ({}));
      toast.error(err.error || `Errore ${res.status}`);
    }
    fetchRequests();
    fetchCalendar();
  }

  async function handleConfirm(id: string) {
    const res = await fetch(`/api/leaves/${id}/confirm`, { method: "POST" });
    if (res.ok) {
      toast.success("Giorno predittore confermato");
    } else {
      const err = await res.json().catch(() => ({}));
      toast.error(err.error || `Errore ${res.status}`);
    }
    fetchRequests();
    fetchCalendar();
  }

  async function handleDelete(r: LeaveRequest) {
    const period =
      r.startDate === r.endDate
        ? r.startDate
        : `dal ${r.startDate} al ${r.endDate}`;

    if (r.status === "APPROVED") {
      const { confirmed, value: reason } = await confirmWithPrompt({
        title: "Elimina ferie già approvate",
        message: (
          <>
            Stai eliminando le ferie <strong>già approvate</strong> di{" "}
            <strong>{r.employeeName}</strong> {period}.
            <br />
            <br />
            Il dipendente sarà notificato della cancellazione via email e
            Telegram (se configurato). Vuoi continuare?
          </>
        ),
        promptLabel: "Motivo (comunicato al dipendente)",
        promptPlaceholder: "Opzionale, es. annullata su richiesta del dipendente",
        promptMultiline: true,
        confirmLabel: "Elimina e notifica",
        danger: true,
      });
      if (!confirmed) return;

      const res = await fetch(`/api/leaves/${r.id}`, {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ reason: reason || null }),
      });
      if (res.ok) {
        toast.success("Ferie eliminate. Dipendente notificato.");
      } else {
        const err = await res.json().catch(() => ({}));
        toast.error(err.error || "Errore nella cancellazione");
      }
      fetchRequests();
      fetchCalendar();
      return;
    }

    const ok = await confirm({
      title: "Elimina richiesta",
      message:
        r.status === "PENDING"
          ? `Eliminare la richiesta in attesa di ${r.employeeName} ${period}? Il dipendente sarà notificato.`
          : `Eliminare questa richiesta rifiutata di ${r.employeeName} ${period}?`,
      confirmLabel: "Elimina",
      danger: true,
    });
    if (!ok) return;

    const res = await fetch(`/api/leaves/${r.id}`, { method: "DELETE" });
    if (res.ok) {
      toast.success("Richiesta eliminata");
    } else {
      const err = await res.json().catch(() => ({}));
      toast.error(err.error || "Errore nella cancellazione");
    }
    fetchRequests();
    fetchCalendar();
  }

  // ── Calendar helpers ──

  function changeMonth(delta: number) {
    const [y, m] = calendarMonth.split("-").map(Number);
    const d = new Date(y, m - 1 + delta, 1);
    setCalendarMonth(`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`);
  }

  const monthLabel = (() => {
    const [y, m] = calendarMonth.split("-").map(Number);
    return new Date(y, m - 1).toLocaleDateString("it-IT", { month: "long", year: "numeric" });
  })();

  const firstDay = (() => {
    const [y, m] = calendarMonth.split("-").map(Number);
    const d = new Date(y, m - 1, 1).getDay();
    return d === 0 ? 6 : d - 1;
  })();

  const selectTab = (next: typeof tab, focus = false) => {
    setTab(next);
    if (!focus) return;
    const id = next === "byEmployee" ? "employees" : next;
    requestAnimationFrame(() => {
      const target = document.getElementById(`leaves-tab-${id}`);
      target?.focus();
      target?.scrollIntoView({ block: "nearest", inline: "nearest" });
    });
  };

  const handleTabKeyDown = (event: React.KeyboardEvent<HTMLButtonElement>) => {
    if (!["ArrowLeft", "ArrowRight", "Home", "End"].includes(event.key)) return;
    event.preventDefault();
    const views: readonly (typeof tab)[] = isLeavesAdmin
      ? (["calendar", "requests", "byEmployee"] as const)
      : (["calendar", "requests"] as const);
    const current = views.indexOf(tab);
    const next = event.key === "Home" ? views[0]
      : event.key === "End" ? views[views.length - 1]
      : event.key === "ArrowRight" ? views[(current + 1) % views.length]
      : views[(current - 1 + views.length) % views.length];
    selectTab(next, true);
  };

  const pendingCount = useMemo(
    () => requests.filter((r) => r.status === "PENDING").length,
    [requests]
  );

  return (
    <div className="space-y-8 font-body">
      <header className="flex flex-col gap-5 border-b border-outline-variant/50 pb-6 lg:flex-row lg:items-end lg:justify-between">
        <div className="min-w-0">
          <PageTitle icon={CalendarCheck} className="font-display text-2xl font-semibold tracking-display text-primary">
            Ferie & Permessi
          </PageTitle>
          <p className="mt-2 text-sm text-on-surface-variant">
            Gestisci ferie, permessi ROL, malattie e assenze
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2 sm:gap-3">
          {pendingCount > 0 && (
            <span className="inline-flex min-h-11 items-center gap-2 pr-2 text-sm font-medium text-warning">
              <Hourglass className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" />
              {pendingCount} da approvare
            </span>
          )}
          {isLeavesAdmin && (
            <Link
              href="/leaves/amortization"
              className="inline-flex min-h-11 items-center justify-center gap-2 whitespace-nowrap rounded-lg border border-outline-variant/60 px-4 text-sm font-medium text-on-surface transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus hover:bg-surface-container-low active:bg-surface-container"
            >
              <CalendarClock className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" />
              Piano ammortamento
            </Link>
          )}
          <button
            type="button"
            onClick={() => setShowForm(true)}
            className="inline-flex min-h-11 items-center justify-center gap-2 whitespace-nowrap rounded-lg bg-primary px-4 text-sm font-semibold text-on-primary transition-colors hover:bg-primary-container active:bg-primary/90 disabled:cursor-not-allowed disabled:opacity-55 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus"
          >
            <Plus className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" />
            Nuova richiesta
          </button>
        </div>
      </header>

      <div
        role="tablist"
        aria-label="Viste ferie e permessi"
        className="flex border-b border-outline-variant/60"
      >
        <button
          id="leaves-tab-calendar"
          type="button"
          role="tab"
          aria-selected={tab === "calendar"}
          aria-controls="leaves-panel-calendar"
          tabIndex={tab === "calendar" ? 0 : -1}
          onKeyDown={handleTabKeyDown}
          onClick={() => setTab("calendar")}
          className={`inline-flex min-h-11 min-w-0 flex-1 items-center justify-center gap-2 whitespace-nowrap border-b-2 px-2 text-xs font-medium sm:px-4 sm:text-sm transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus ${tab === "calendar" ? "border-primary text-primary" : "border-transparent text-on-surface-variant hover:text-on-surface active:text-primary"}`}
        >
          <Calendar className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" />
          Calendario
        </button>
        <button
          id="leaves-tab-requests"
          type="button"
          role="tab"
          aria-selected={tab === "requests"}
          aria-controls="leaves-panel-requests"
          tabIndex={tab === "requests" ? 0 : -1}
          onKeyDown={handleTabKeyDown}
          onClick={() => setTab("requests")}
          className={`inline-flex min-h-11 min-w-0 flex-1 items-center justify-center gap-2 whitespace-nowrap border-b-2 px-2 text-xs font-medium sm:px-4 sm:text-sm transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus ${tab === "requests" ? "border-primary text-primary" : "border-transparent text-on-surface-variant hover:text-on-surface active:text-primary"}`}
        >
          <List className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" />
          Richieste
          {pendingCount > 0 && (
            <span className="tabular-nums text-xs text-warning">({pendingCount})</span>
          )}
        </button>
        {isLeavesAdmin && (
          <button
            id="leaves-tab-employees"
            type="button"
            role="tab"
            aria-selected={tab === "byEmployee"}
            aria-controls="leaves-panel-employees"
            tabIndex={tab === "byEmployee" ? 0 : -1}
            onKeyDown={handleTabKeyDown}
            onClick={() => setTab("byEmployee")}
            className={`inline-flex min-h-11 min-w-0 flex-1 items-center justify-center gap-2 whitespace-nowrap border-b-2 px-2 text-xs font-medium sm:px-4 sm:text-sm transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus ${tab === "byEmployee" ? "border-primary text-primary" : "border-transparent text-on-surface-variant hover:text-on-surface active:text-primary"}`}
          >
            <Users className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" />
            Per dipendente
          </button>
        )}
      </div>

      {isLeavesAdmin && monteTrend && (
        <section aria-label="Andamento monte ferie e permessi" className="border-t border-outline-variant/50 pt-6">
          <MonteTrendChart data={monteTrend} />
        </section>
      )}

      <div className="space-y-8">
        <div
          id="leaves-panel-calendar"
          role="tabpanel"
          aria-labelledby="leaves-tab-calendar"
          hidden={tab !== "calendar"}
        >
          {tab === "calendar" && !ganttMode && (
            <CalendarView
              calendarDays={calendarDays}
              status={calendarStatus}
              onRetry={fetchCalendar}
              calendarMonth={calendarMonth}
              monthLabel={monthLabel}
              firstDay={firstDay}
              onChangeMonth={changeMonth}
              onSelectEmployee={setSelectedEmployee}
              onGanttMode={() => setGanttMode(true)}
              onEdit={isLeavesAdmin ? (ev) => setEditingRequest(ev as unknown as LeaveRequest) : undefined}
            />
          )}
          {tab === "calendar" && ganttMode && (
            <GanttCalendar
              calendarDays={calendarDays}
              monthLabel={monthLabel}
              onChangeMonth={changeMonth}
              onClose={() => setGanttMode(false)}
            />
          )}
        </div>

        <div
          id="leaves-panel-requests"
          role="tabpanel"
          aria-labelledby="leaves-tab-requests"
          hidden={tab !== "requests"}
        >
          {tab === "requests" && (
            <RequestsList
              requests={requests}
              status={requestsStatus}
              onRetry={fetchRequests}
              statusFilter={statusFilter}
              onStatusFilter={setStatusFilter}
              onApprove={handleApprove}
              onReject={handleReject}
              onDelete={handleDelete}
              onEdit={setEditingRequest}
              onConfirm={handleConfirm}
              onSelectEmployee={setSelectedEmployee}
              isAdmin={isLeavesAdmin}
            />
          )}
        </div>

        {isLeavesAdmin && (
          <div
            id="leaves-panel-employees"
            role="tabpanel"
            aria-labelledby="leaves-tab-employees"
            hidden={tab !== "byEmployee"}
          >
            {tab === "byEmployee" && (
              <ByEmployeeView
                loading={byEmployeeLoading}
                cards={byEmployee}
                onRefresh={fetchByEmployee}
              />
            )}
          </div>
        )}

        {selectedEmployee && balance && (
          <BalanceCard balance={balance} employeeName={employees.find((e) => e.id === selectedEmployee)?.name ?? ""} onClose={() => setSelectedEmployee(null)} />
        )}

      </div>

      {showForm && (
        <CreateLeaveModal
          employees={employees}
          onClose={() => setShowForm(false)}
          onCreated={() => {
            setShowForm(false);
            fetchRequests();
            fetchCalendar();
          }}
          loading={loading}
          setLoading={setLoading}
        />
      )}

      {editingRequest && (
        <EditLeaveModal
          request={editingRequest}
          onClose={() => setEditingRequest(null)}
          onSaved={() => {
            fetchRequests();
            fetchCalendar();
            if (tab === "byEmployee") fetchByEmployee();
            if (selectedEmployee) fetchBalance(selectedEmployee);
          }}
        />
      )}
    </div>
  );
}
