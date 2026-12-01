"use client";

import { useState, useRef, useEffect } from "react";
import { useSession, signOut } from "next-auth/react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Toaster, toast } from "sonner";
import { Sidebar } from "./Sidebar";
import { Menu, PanelLeftClose, LogOut, User, ChevronDown } from "lucide-react";
import { NotificationsProvider } from "./NotificationsProvider";
import { NotificationBell } from "./NotificationBell";
import { NotificationToast } from "./NotificationToast";
import { ConfirmProvider } from "./ConfirmProvider";
import { getInitials } from "@/lib/avatar-utils";
import { StatusBadge } from "@/components/StatusBadge";
import type { TenantBranding } from "@/types/tenant";

type TenantOption = { id: string; slug: string; name: string; role: string };

export function DashboardShell({ children, brand }: { children: React.ReactNode; brand: TenantBranding }) {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const { data: session, update: updateSession } = useSession();
  const router = useRouter();
  const [tenants, setTenants] = useState<TenantOption[]>([]);
  const [switchingTenant, setSwitchingTenant] = useState(false);

  useEffect(() => {
    setSidebarOpen(window.innerWidth >= 1024);
  }, []);

  useEffect(() => {
    fetch("/api/tenant")
      .then((response) => (response.ok ? response.json() : []))
      .then((data: TenantOption[]) => setTenants(data))
      .catch(() => setTenants([]));
  }, []);

  const activeTenantId = session?.user?.activeTenantId ?? "ePartner";
  const userName = session?.user?.name ?? "Utente";
  const userEmail = session?.user?.email ?? "";
  const userRole = session?.user?.role ?? "EMPLOYEE";
  const userEmployeeId = session?.user?.employeeId ?? null;
  const initials = getInitials(userName);

  const [userMenuOpen, setUserMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!userMenuOpen) return;
    const onClick = (event: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
        setUserMenuOpen(false);
      }
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setUserMenuOpen(false);
    };
    document.addEventListener("mousedown", onClick);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("mousedown", onClick);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [userMenuOpen]);

  const switchTenant = async (tenantId: string) => {
    if (tenantId === activeTenantId) return;
    setSwitchingTenant(true);
    try {
      const response = await fetch("/api/tenant/switch", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ tenantId }),
      });
      if (!response.ok) {
        toast.error("Impossibile cambiare tenant");
        return;
      }
      await updateSession();
      router.refresh();
    } finally {
      setSwitchingTenant(false);
    }
  };

  return (
    <ConfirmProvider>
      <NotificationsProvider>
        <Toaster position="top-center" richColors closeButton toastOptions={{ duration: 4000 }} />
        <div className="flex h-dvh overflow-hidden bg-paper">
          {sidebarOpen && (
            <button
              type="button"
              aria-label="Chiudi navigazione"
              onClick={() => setSidebarOpen(false)}
              className="fixed inset-0 z-40 bg-ink/30 lg:hidden"
            />
          )}

          <Sidebar open={sidebarOpen} onClose={() => setSidebarOpen(false)} brand={brand} />

          <main
            id="main-content"
            tabIndex={-1}
            className={`min-h-screen flex-1 overflow-y-auto ${sidebarOpen ? "lg:pl-64" : "pl-0"}`}
          >
            <header
              className={`fixed right-0 top-0 z-30 flex h-16 w-full items-center justify-between border-b border-rule bg-paper px-3 sm:px-6 ${
                sidebarOpen ? "lg:w-[calc(100%-16rem)]" : ""
              }`}
            >
              <button
                type="button"
                onClick={() => setSidebarOpen(!sidebarOpen)}
                aria-label={sidebarOpen ? "Chiudi sidebar" : "Apri sidebar"}
                aria-expanded={sidebarOpen}
                aria-controls="main-sidebar"
                className="flex h-11 w-11 shrink-0 items-center justify-center rounded-card text-ink-2 transition-colors duration-150 hover:bg-paper-2 hover:text-ink active:bg-paper-3 focus-visible:outline-focus motion-reduce:transition-none"
              >
                {sidebarOpen ? (
                  <PanelLeftClose className="h-5 w-5" strokeWidth={1.5} aria-hidden="true" />
                ) : (
                  <Menu className="h-5 w-5" strokeWidth={1.5} aria-hidden="true" />
                )}
              </button>

              <div className="flex min-w-0 items-center gap-1 sm:gap-2">
                {tenants.length > 1 && (
                  <label className="flex min-w-0 items-center gap-2 text-xs text-ink-2">
                    <span className="hidden sm:inline">Tenant</span>
                    <select
                      name="active-tenant"
                      autoComplete="off"
                      aria-label="Tenant attivo"
                      value={activeTenantId}
                      disabled={switchingTenant}
                      onChange={(event) => switchTenant(event.target.value)}
                      className="min-h-11 max-w-36 truncate rounded-card border border-rule bg-paper px-2 text-sm text-ink focus-visible:outline-focus disabled:cursor-not-allowed disabled:opacity-55 sm:max-w-56"
                    >
                      {tenants.map((tenant) => (
                        <option key={tenant.id} value={tenant.id}>{tenant.name}</option>
                      ))}
                    </select>
                  </label>
                )}
                {userRole === "ADMIN" && <NotificationBell />}

                <div ref={menuRef} className="relative">
                  <button
                    type="button"
                    onClick={() => setUserMenuOpen(!userMenuOpen)}
                    aria-expanded={userMenuOpen}
                    aria-haspopup="menu"
                    aria-controls="user-menu"
                    className="flex min-h-11 items-center gap-2 rounded-card px-1.5 transition-colors duration-150 hover:bg-paper-2 active:bg-paper-3 focus-visible:outline-focus motion-reduce:transition-none sm:px-2"
                  >
                    <span className="flex h-8 w-8 items-center justify-center rounded-full bg-paper-3 text-xs font-semibold text-ink-2">
                      {initials}
                    </span>
                    <span className="hidden max-w-40 truncate text-sm font-medium text-ink sm:inline">{userName}</span>
                    <ChevronDown className="h-4 w-4 text-muted" strokeWidth={1.5} aria-hidden="true" />
                  </button>

                  {userMenuOpen && (
                    <div
                      id="user-menu"
                      role="menu"
                      className="absolute right-0 z-50 mt-2 w-64 max-w-[calc(100vw-2rem)] overflow-hidden rounded-card border border-rule bg-paper shadow-elevated"
                    >
                      <div className="border-b border-rule px-4 py-3">
                        <p className="break-words text-sm font-semibold text-ink">{userName}</p>
                        <p className="break-words text-xs text-ink-2">{userEmail}</p>
                        <StatusBadge kind={userRole === "ADMIN" ? "info" : "neutral"} className="mt-2">
                          {userRole === "ADMIN" ? "Amministratore" : "Dipendente"}
                        </StatusBadge>
                      </div>
                      <div className="p-1">
                        {userEmployeeId && (
                          <Link
                            href={`/employees/${userEmployeeId}/edit`}
                            role="menuitem"
                            onClick={() => setUserMenuOpen(false)}
                            className="flex min-h-11 items-center gap-2 px-3 text-sm text-ink transition-colors duration-150 hover:bg-paper-2 active:bg-paper-3 focus-visible:outline-focus motion-reduce:transition-none"
                          >
                            <User className="h-4 w-4 text-muted" strokeWidth={1.5} aria-hidden="true" />
                            Il mio profilo
                          </Link>
                        )}
                        <button
                          type="button"
                          role="menuitem"
                          onClick={() => signOut({ callbackUrl: "/login" })}
                          className="flex min-h-11 w-full items-center gap-2 px-3 text-sm text-error transition-colors duration-150 hover:bg-error-container/50 active:bg-error-container focus-visible:outline-focus motion-reduce:transition-none"
                        >
                          <LogOut className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" />
                          Esci
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            </header>

            <div className="w-full px-4 pb-16 pt-24 sm:px-6 lg:px-8">{children}</div>
          </main>
          <NotificationToast />
        </div>
      </NotificationsProvider>
    </ConfirmProvider>
  );
}
