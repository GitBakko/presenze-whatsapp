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

type TenantOption = { id: string; slug: string; name: string; role: string };

export function DashboardShell({ children }: { children: React.ReactNode }) {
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
        <div className="flex h-dvh overflow-hidden">
          {sidebarOpen && (
            <button
              type="button"
              aria-label="Chiudi navigazione"
              onClick={() => setSidebarOpen(false)}
              className="fixed inset-0 z-40 bg-black/30 lg:hidden"
            />
          )}

          <Sidebar open={sidebarOpen} onClose={() => setSidebarOpen(false)} />

          <main
            id="main-content"
            className={`min-h-screen flex-1 overflow-y-auto ${sidebarOpen ? "lg:pl-64" : "pl-0"}`}
          >
            <header
              className={`fixed right-0 top-0 z-30 flex h-16 items-center justify-between border-b border-surface-container bg-surface px-4 sm:px-8 ${
                sidebarOpen ? "lg:w-[calc(100%-16rem)]" : "w-full"
              }`}
            >
              <button
                type="button"
                onClick={() => setSidebarOpen(!sidebarOpen)}
                aria-label={sidebarOpen ? "Chiudi sidebar" : "Apri sidebar"}
                aria-expanded={sidebarOpen}
                aria-controls="main-sidebar"
                className="flex h-11 w-11 items-center justify-center rounded-lg text-on-surface-variant transition-colors hover:bg-surface-container-low hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40"
              >
                {sidebarOpen ? (
                  <PanelLeftClose className="h-5 w-5" aria-hidden="true" />
                ) : (
                  <Menu className="h-5 w-5" aria-hidden="true" />
                )}
              </button>

              <div className="flex items-center gap-2">
                {tenants.length > 1 && (
                  <label className="flex items-center gap-2 text-xs text-on-surface-variant">
                    <span className="hidden sm:inline">Tenant</span>
                    <select
                      aria-label="Tenant attivo"
                      value={activeTenantId}
                      disabled={switchingTenant}
                      onChange={(event) => switchTenant(event.target.value)}
                      className="min-h-11 rounded-lg border border-outline-variant/40 bg-surface-container-lowest px-2 text-sm text-on-surface focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40"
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
                    className="flex min-h-11 items-center gap-2 rounded-lg px-2 py-1.5 transition-colors hover:bg-surface-container-low focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40"
                  >
                    <span className="flex h-8 w-8 items-center justify-center rounded-full bg-primary-container text-xs font-semibold text-on-primary-container">
                      {initials}
                    </span>
                    <span className="hidden text-sm font-medium text-on-surface sm:inline">{userName}</span>
                    <ChevronDown className="h-3.5 w-3.5 text-on-surface-variant" aria-hidden="true" />
                  </button>

                  {userMenuOpen && (
                    <div
                      id="user-menu"
                      role="menu"
                      className="absolute right-0 z-50 mt-2 w-64 rounded-xl border border-outline-variant/30 bg-surface-container-lowest shadow-elevated"
                    >
                      <div className="border-b border-surface-container px-4 py-3">
                        <p className="text-sm font-semibold text-on-surface">{userName}</p>
                        <p className="break-words text-xs text-on-surface-variant">{userEmail}</p>
                        <StatusBadge kind={userRole === "ADMIN" ? "info" : "neutral"} className="mt-1">
                          {userRole === "ADMIN" ? "Amministratore" : "Dipendente"}
                        </StatusBadge>
                      </div>
                      <div className="p-1">
                        {userEmployeeId && (
                          <Link
                            href={`/employees/${userEmployeeId}/edit`}
                            role="menuitem"
                            onClick={() => setUserMenuOpen(false)}
                            className="flex min-h-11 items-center gap-2 rounded-lg px-3 py-2 text-sm text-on-surface transition-colors hover:bg-surface-container-low focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40"
                          >
                            <User className="h-4 w-4 text-on-surface-variant" aria-hidden="true" />
                            Il mio profilo
                          </Link>
                        )}
                        <button
                          type="button"
                          role="menuitem"
                          onClick={() => signOut({ callbackUrl: "/login" })}
                          className="flex min-h-11 w-full items-center gap-2 rounded-lg px-3 py-2 text-sm text-error transition-colors hover:bg-error-container/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-error/40"
                        >
                          <LogOut className="h-4 w-4" aria-hidden="true" />
                          Esci
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            </header>

            <div className="mx-auto w-full max-w-[1600px] px-4 pb-12 pt-24 sm:px-8">{children}</div>
          </main>
          <NotificationToast />
        </div>
      </NotificationsProvider>
    </ConfirmProvider>
  );
}
