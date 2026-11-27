"use client";

import { useEffect, useState, useCallback, useMemo } from "react";
import { useSession } from "next-auth/react";
import { toast } from "sonner";
import Link from "next/link";
import {
  Hourglass, Plus, Calendar, List, Users, CalendarClock,
} from "lucide-react";
import { StatusBadge } from "@/components/StatusBadge";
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
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [showForm, setShowForm] = useState(false);
  const [loading, setLoading] = useState(false);
  const [selectedEmployee, setSelectedEmployee] = useState<string | null>(null);
  const [balance, setBalance] = useState<LeaveBalance | null>(null);
  const [byEmployee, setByEmployee] = useState<ByEmployeeCard[]>([]);
  const [byEmployeeLoading, setByEmployeeLoading] = useState(false);
  const [editingRequest, setEditingRequest] = useState<LeaveRequest | null>(null);
  const [monteTrend, setMonteTrend] = useState<MonteTrend | null>(null);

  // ── Fetch data ──

  const fetchCalendar = useCallback(async () => {
    const res = await fetch(`/api/leaves/calendar?month=${calendarMonth}`);
    if (res.ok) {
      const data = await res.json();
      setCalendarDays(data.calendar);
    }
  }, [calendarMonth]);

  const fetchRequests = useCallback(async () => {
    const params = new URLSearchParams();
    if (statusFilter !== "ALL") params.set("status", statusFilter);
    const res = await fetch(`/api/leaves?${params}`);
    if (res.ok) setRequests(await res.json());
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
        promptPlaceholder: "Opzionale — es. annullata su richiesta del dipendente",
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

  const pendingCount = useMemo(
    () => requests.filter((r) => r.status === "PENDING").length,
    [requests]
  );

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="font-display text-2xl font-semibold tracking-tight text-primary">
            Ferie & Permessi
          </h1>
          <p className="mt-1 text-sm text-on-surface-variant">
            Gestisci ferie, permessi ROL, malattie e assenze
          </p>
        </div>
        <div className="flex items-center gap-3">
          {pendingCount > 0 && (
            <StatusBadge kind="warning">
              <Hourglass className="h-3.5 w-3.5" />
              {pendingCount} da approvare
            </StatusBadge>
          )}
          {isLeavesAdmin && (
            <Link
              href="/leaves/amortization"
              className="inline-flex items-center gap-2 rounded-lg bg-surface-container px-4 py-2 text-sm font-semibold text-on-surface-variant transition-colors hover:bg-surface-container-high"
            >
              <CalendarClock className="h-4 w-4" />
              Piano ammortamento
            </Link>
          )}
          <button
            onClick={() => setShowForm(true)}
            className="inline-flex items-center gap-2 rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-on-primary shadow-sm transition-colors hover:bg-primary/90"
          >
            <Plus className="h-4 w-4" />
            Nuova richiesta
          </button>
        </div>
      </div>

      {/* Balance card for selected employee */}
      {selectedEmployee && balance && (
        <BalanceCard balance={balance} employeeName={employees.find((e) => e.id === selectedEmployee)?.name ?? ""} onClose={() => setSelectedEmployee(null)} />
      )}

      {/* Andamento monte ferie/permessi (admin) */}
      {isLeavesAdmin && monteTrend && <MonteTrendChart data={monteTrend} />}

      {/* Tabs */}
      <div role="tablist" className="flex gap-1 rounded-lg bg-surface-container-high p-1">
        <button
          role="tab"
          aria-selected={tab === "calendar"}
          onClick={() => setTab("calendar")}
          className={`flex-1 rounded-md px-4 py-2 text-sm font-semibold transition-colors ${tab === "calendar" ? "bg-surface-container-lowest text-primary shadow-sm" : "text-on-surface-variant hover:text-primary"}`}
        >
          <Calendar className="mr-1 inline h-4 w-4 align-middle text-primary" />
          Calendario
        </button>
        <button
          role="tab"
          aria-selected={tab === "requests"}
          onClick={() => setTab("requests")}
          className={`flex-1 rounded-md px-4 py-2 text-sm font-semibold transition-colors ${tab === "requests" ? "bg-surface-container-lowest text-primary shadow-sm" : "text-on-surface-variant hover:text-primary"}`}
        >
          <List className="mr-1 inline h-4 w-4 align-middle text-tertiary" />
          Richieste
          {pendingCount > 0 && (
            <StatusBadge kind="warning">{pendingCount}</StatusBadge>
          )}
        </button>
        {isLeavesAdmin && (
        <button
          role="tab"
          aria-selected={tab === "byEmployee"}
          onClick={() => setTab("byEmployee")}
          className={`flex-1 rounded-md px-4 py-2 text-sm font-semibold transition-colors ${tab === "byEmployee" ? "bg-surface-container-lowest text-primary shadow-sm" : "text-on-surface-variant hover:text-primary"}`}
        >
          <Users className="mr-1 inline h-4 w-4 align-middle text-success" />
          Per dipendente
        </button>
        )}
      </div>

      {/* Tab content */}
      {tab === "calendar" && !ganttMode && (
        <CalendarView
          calendarDays={calendarDays}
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

      {tab === "requests" && (
        <RequestsList
          requests={requests}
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

      {tab === "byEmployee" && (
        <ByEmployeeView
          loading={byEmployeeLoading}
          cards={byEmployee}
          onRefresh={fetchByEmployee}
        />
      )}

      {/* Create form modal */}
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

      {/* Edit form modal */}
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
