"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useSession } from "next-auth/react";
import { useCallback, useEffect, useState } from "react";
import {
  LayoutDashboard,
  Users,
  CalendarCheck,
  AlertTriangle,
  FileBarChart,
  Clock,
  ClipboardCheck,
  Settings,
  X,
} from "lucide-react";
import { useNotificationsContext } from "./NotificationsProvider";

interface NavItem {
  href: string;
  label: string;
  icon: typeof LayoutDashboard;
  adminOnly?: boolean;
}

const navItems: NavItem[] = [
  { href: "/", label: "Dashboard", icon: LayoutDashboard },
  { href: "/employees", label: "Dipendenti", icon: Users, adminOnly: true },
  { href: "/records", label: "Timbrature", icon: Clock },
  { href: "/presenze", label: "Revisione presenze", icon: ClipboardCheck, adminOnly: true },
  { href: "/leaves", label: "Ferie e permessi", icon: CalendarCheck },
  { href: "/anomalies", label: "Anomalie", icon: AlertTriangle, adminOnly: true },
  { href: "/reports", label: "Report", icon: FileBarChart, adminOnly: true },
];

interface SidebarProps {
  open: boolean;
  onClose: () => void;
}

function navigationClass(active: boolean) {
  return `mx-3 flex min-h-11 items-center gap-3 rounded-r-lg border-l-2 px-3 py-2 text-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40 lg:min-h-9 ${
    active
      ? "border-primary bg-surface-container font-semibold text-primary"
      : "border-transparent text-on-surface-variant hover:bg-surface-container hover:text-primary"
  }`;
}

export function Sidebar({ open, onClose }: SidebarProps) {
  const pathname = usePathname();
  const { data: session } = useSession();
  const role = session?.user?.role ?? "EMPLOYEE";
  const isAdmin = role === "ADMIN";
  const [pendingLeaves, setPendingLeaves] = useState(0);
  const [anomalyCount, setAnomalyCount] = useState(0);
  const { lastEvent } = useNotificationsContext();

  const refetchPending = useCallback(() => {
    fetch("/api/leaves?status=PENDING")
      .then((r) => (r.ok ? r.json() : []))
      .then((data: unknown[]) => setPendingLeaves(data.length))
      .catch(() => {});
  }, []);

  const refetchAnomalies = useCallback(() => {
    if (!isAdmin) return;
    fetch("/api/anomalies/count")
      .then((r) => (r.ok ? r.json() : { count: 0 }))
      .then((data: { count: number }) => setAnomalyCount(data.count))
      .catch(() => {});
  }, [isAdmin]);

  useEffect(() => {
    refetchPending();
    refetchAnomalies();
  }, [pathname, refetchPending, refetchAnomalies]);

  useEffect(() => {
    if (!lastEvent) return;
    if (lastEvent.action.startsWith("LEAVE_")) {
      refetchPending();
    } else if (
      lastEvent.action === "RECORD_CREATED" ||
      lastEvent.action === "RECORD_UPDATED" ||
      lastEvent.action === "RECORD_DELETED" ||
      lastEvent.action === "ENTRY" ||
      lastEvent.action === "EXIT" ||
      lastEvent.action === "PAUSE_START" ||
      lastEvent.action === "PAUSE_END" ||
      lastEvent.action === "ANOMALY_RESOLVED"
    ) {
      refetchAnomalies();
    }
  }, [lastEvent, refetchPending, refetchAnomalies]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [open, onClose]);

  const handleNavigate = () => {
    if (window.innerWidth < 1024) onClose();
  };

  return (
    <aside
      id="main-sidebar"
      aria-label="Navigazione principale"
      className={`fixed left-0 top-0 z-50 flex h-dvh w-64 flex-col bg-surface-container-low py-5 transition-transform duration-300 ease-editorial motion-reduce:transition-none ${
        open ? "translate-x-0" : "-translate-x-full"
      }`}
    >
      <div className="mb-8 flex items-center justify-between px-5">
        <div className="flex items-center gap-3">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/logo.svg" alt="" width={48} height={32} className="h-8 w-12" />
          <div>
            <span className="font-display text-base font-semibold tracking-tight text-primary">
              ePartner <span className="text-primary-container">HR</span>
            </span>
            <p className="text-xs text-on-surface-variant">Gestione presenze</p>
          </div>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Chiudi navigazione"
          className="flex h-11 w-11 items-center justify-center rounded-lg text-on-surface-variant transition-colors hover:bg-surface-container hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40 lg:hidden"
        >
          <X className="h-5 w-5" aria-hidden="true" />
        </button>
      </div>

      <nav className="flex-1 overflow-y-auto overscroll-contain">
        <ul role="list" className="space-y-1">
          {navItems.filter((item) => !item.adminOnly || isAdmin).map((item) => {
            const isActive = item.href === "/" ? pathname === "/" : pathname.startsWith(item.href);
            return (
              <li key={item.href}>
                <Link
                  href={item.href}
                  onClick={handleNavigate}
                  aria-current={isActive ? "page" : undefined}
                  className={navigationClass(isActive)}
                >
                  <item.icon
                    className={`h-[18px] w-[18px] shrink-0 ${isActive ? "text-primary" : "text-on-surface-variant"}`}
                    strokeWidth={1.5}
                    aria-hidden="true"
                  />
                  <span>{item.label}</span>
                  {item.href === "/leaves" && pendingLeaves > 0 && (
                    <span className="ml-auto inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-warning-container px-1 text-xs font-semibold tabular-nums text-warning">
                      {pendingLeaves}
                      <span className="sr-only"> richieste in attesa</span>
                    </span>
                  )}
                  {item.href === "/anomalies" && anomalyCount > 0 && (
                    <span className="ml-auto inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-warning-container px-1 text-xs font-semibold tabular-nums text-warning">
                      {anomalyCount}
                      <span className="sr-only"> anomalie da verificare</span>
                    </span>
                  )}
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>

      <div className="border-t border-outline-variant/30 pt-4">
        {isAdmin && (
          <Link
            href="/settings"
            onClick={handleNavigate}
            aria-current={pathname.startsWith("/settings") ? "page" : undefined}
            className={navigationClass(pathname.startsWith("/settings"))}
          >
            <Settings
              className={`h-[18px] w-[18px] shrink-0 ${pathname.startsWith("/settings") ? "text-primary" : "text-on-surface-variant"}`}
              strokeWidth={1.5}
              aria-hidden="true"
            />
            <span>Impostazioni</span>
          </Link>
        )}
      </div>
    </aside>
  );
}
