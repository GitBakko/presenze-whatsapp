"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useSession } from "next-auth/react";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  LayoutDashboard,
  Users,
  CalendarCheck,
  AlertTriangle,
  FileBarChart,
  Clock,
  ClipboardCheck,
  Settings,
  History,
  Pencil,
  X,
} from "lucide-react";
import { useNotificationsContext } from "./NotificationsProvider";
import { DEFAULT_TENANT_BRANDING, type TenantBranding } from "@/types/tenant";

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
  { href: "/corrections", label: "Rettifiche", icon: Pencil },
  { href: "/presenze", label: "Revisione presenze", icon: ClipboardCheck, adminOnly: true },
  { href: "/leaves", label: "Ferie e permessi", icon: CalendarCheck },
  { href: "/anomalies", label: "Anomalie", icon: AlertTriangle, adminOnly: true },
  { href: "/reports", label: "Report", icon: FileBarChart, adminOnly: true },
];

interface SidebarProps {
  open: boolean;
  onClose: () => void;
  brand?: TenantBranding;
}

function navigationClass(active: boolean) {
  return `mx-3 flex min-h-11 items-center gap-3 rounded-r-card border-l-2 px-3 text-sm transition-colors duration-150 ease-out focus-visible:outline-focus motion-reduce:transition-none ${
    active
      ? "border-accent bg-paper text-ink"
      : "border-transparent text-ink-2 hover:bg-paper-3 hover:text-ink active:bg-paper-3"
  }`;
}

export function Sidebar({ open, onClose, brand = DEFAULT_TENANT_BRANDING }: SidebarProps) {
  const pathname = usePathname();
  const { data: session } = useSession();
  const role = session?.user?.role ?? "EMPLOYEE";
  const isAdmin = role === "ADMIN";
  const [pendingLeaves, setPendingLeaves] = useState(0);
  const [anomalyCount, setAnomalyCount] = useState(0);
  const { lastEvent } = useNotificationsContext();
  const sidebarRef = useRef<HTMLElement>(null);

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
    if (!open || window.innerWidth >= 1024) return;
    const previousFocus = document.activeElement as HTMLElement | null;
    const sidebar = sidebarRef.current;
    const getFocusable = () => Array.from(
      sidebar?.querySelectorAll<HTMLElement>("a[href], button:not([disabled]), select:not([disabled]), [tabindex]:not([tabindex='-1'])") ?? [],
    );
    getFocusable()[0]?.focus();

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        onClose();
        return;
      }
      if (event.key !== "Tab") return;
      const focusable = getFocusable();
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last?.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first?.focus();
      }
    };

    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("keydown", onKeyDown);
      previousFocus?.focus();
    };
  }, [open, onClose]);

  const handleNavigate = () => {
    if (window.innerWidth < 1024) onClose();
  };

  return (
    <aside
      ref={sidebarRef}
      id="main-sidebar"
      aria-label="Navigazione principale"
      aria-hidden={!open}
      inert={!open}
      className={`fixed left-0 top-0 z-50 flex h-dvh w-64 flex-col border-r border-rule bg-paper-2 py-4 transition-transform duration-300 ease-out motion-reduce:transition-none ${
        open ? "translate-x-0" : "-translate-x-full"
      }`}
    >
      <div className="mb-6 flex min-h-12 items-center justify-between px-5">
        <div className="flex min-w-0 items-center gap-3">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={brand.logoUrl} alt={brand.name} width={48} height={32} className="h-8 w-12 shrink-0 object-contain object-left" />
          <div className="min-w-0">
            <span className="font-display text-base font-semibold tracking-display text-primary">
              {brand.name} <span className="text-primary-container">HR</span>
            </span>
            <p className="text-xs text-ink-2">Gestione presenze</p>
          </div>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Chiudi navigazione"
          className="flex h-11 w-11 shrink-0 items-center justify-center rounded-card text-ink-2 transition-colors duration-150 hover:bg-paper-3 hover:text-ink active:bg-paper-3 focus-visible:outline-focus motion-reduce:transition-none lg:hidden"
        >
          <X className="h-5 w-5" strokeWidth={1.5} aria-hidden="true" />
        </button>
      </div>

      <nav className="flex-1 overflow-y-auto overscroll-contain border-t border-rule pt-3">
        <ul role="list" className="space-y-0.5">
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
                    className={`h-[18px] w-[18px] shrink-0 ${isActive ? "text-accent" : "text-muted"}`}
                    strokeWidth={1.5}
                    aria-hidden="true"
                  />
                  <span className="min-w-0">{item.label}</span>
                  {item.href === "/leaves" && pendingLeaves > 0 && (
                    <span className="ml-auto min-w-5 text-right text-xs font-semibold tabular-nums text-warning">
                      {pendingLeaves}
                      <span className="sr-only"> richieste in attesa</span>
                    </span>
                  )}
                  {item.href === "/anomalies" && anomalyCount > 0 && (
                    <span className="ml-auto min-w-5 text-right text-xs font-semibold tabular-nums text-warning">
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

      <div className="border-t border-rule pt-3">
        {isAdmin && (
          <Link
            href="/settings"
            onClick={handleNavigate}
            aria-current={pathname.startsWith("/settings") ? "page" : undefined}
            className={navigationClass(pathname.startsWith("/settings"))}
          >
            <Settings
              className={`h-[18px] w-[18px] shrink-0 ${pathname.startsWith("/settings") ? "text-accent" : "text-muted"}`}
              strokeWidth={1.5}
              aria-hidden="true"
            />
            <span>Impostazioni</span>
          </Link>
        )}
        <Link
          href="/changelog"
          onClick={handleNavigate}
          aria-current={pathname.startsWith("/changelog") ? "page" : undefined}
          className={navigationClass(pathname.startsWith("/changelog"))}
        >
          <History className={`h-[18px] w-[18px] shrink-0 ${pathname.startsWith("/changelog") ? "text-accent" : "text-muted"}`} strokeWidth={1.5} aria-hidden="true" />
          <span>Changelog</span>
          <span className="ml-auto text-xs tabular-nums text-muted">v{process.env.NEXT_PUBLIC_APP_VERSION ?? "dev"}</span>
        </Link>
      </div>
    </aside>
  );
}
