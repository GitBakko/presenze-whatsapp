"use client";

import { useState } from "react";
import { signIn } from "next-auth/react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import Image from "next/image";
import { CircleAlert, LogIn, LoaderCircle, Lock } from "lucide-react";
import { TenantSwitcher } from "@/components/TenantSwitcher";
import { accentThemeVariables } from "@/lib/tenant-brand-theme";
import type { TenantBranding, TenantChoice } from "@/types/tenant";

export function LoginForm({ brand, requestedTenantSlug = null }: { brand: TenantBranding; requestedTenantSlug?: string | null }) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [tenantChoices, setTenantChoices] = useState<TenantChoice[]>([]);
  const [requiresTenantChoice, setRequiresTenantChoice] = useState(false);
  const [selectedTenantId, setSelectedTenantId] = useState("");
  const router = useRouter();

  const goToDashboard = () => {
    router.push("/");
    router.refresh();
  };

  const activateTenant = async (tenantId: string) => {
    const response = await fetch("/api/tenant/switch", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ tenantId }),
    });
    if (!response.ok) throw new Error("Impossibile attivare il tenant selezionato.");
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setLoading(true);

    try {
      const result = await signIn("credentials", { email, password, redirect: false });
      if (result?.error) {
        setError("Le credenziali inserite non sono valide.");
        return;
      }

      const sessionRes = await fetch("/api/auth/session");
      const session = await sessionRes.json();
      if (session?.user && !(session.user as { active?: boolean }).active) {
        setError("Il tuo account è in attesa di attivazione da parte dell'amministratore.");
        await fetch("/api/auth/signout", { method: "POST" });
        return;
      }
      if (session?.user?.mustChangePassword) {
        goToDashboard();
        return;
      }

      const tenantsRes = await fetch("/api/tenant");
      if (!tenantsRes.ok) throw new Error("Accesso riuscito, ma impossibile caricare i tenant autorizzati.");
      const tenants = await tenantsRes.json() as TenantChoice[];
      if (tenants.length === 0) throw new Error("Il tuo account non ha tenant attivi associati.");

      if (requestedTenantSlug) {
        const requestedTenant = tenants.find((tenant) => tenant.slug === requestedTenantSlug.trim().toLowerCase());
        if (!requestedTenant) throw new Error("Il tenant richiesto non esiste o non è associato al tuo account.");
        await activateTenant(requestedTenant.id);
        goToDashboard();
        return;
      }

      const activeTenantId = session?.user?.activeTenantId ?? tenants[0].id;
      setTenantChoices(tenants);
      setSelectedTenantId(activeTenantId);
      if (tenants.length > 1) {
        setRequiresTenantChoice(true);
      } else {
        goToDashboard();
      }
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Accesso non riuscito.");
    } finally {
      setLoading(false);
    }
  };

  const handleTenantConfirm = async () => {
    setLoading(true);
    setError("");
    try {
      await activateTenant(selectedTenantId);
      goToDashboard();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Impossibile attivare il tenant selezionato.");
      setLoading(false);
    }
  };

  const selectedBrand = tenantChoices.find((tenant) => tenant.id === selectedTenantId) ?? brand;

  return (
    <main
      id="main-content"
      className="relative flex min-h-dvh items-center justify-center overflow-hidden bg-surface p-6"
      style={{
        ...accentThemeVariables(selectedBrand.accentColor),
        ...(selectedBrand.backgroundUrl ? { backgroundImage: `url("${selectedBrand.backgroundUrl}")`, backgroundSize: "cover", backgroundPosition: "center" } : {}),
      }}
    >
      {selectedBrand.backgroundUrl && <div aria-hidden="true" className="pointer-events-none absolute inset-0 bg-surface/75" />}
      <div className="relative z-10 w-full max-w-md">
        <div className="mb-8 text-center">
          <Image src={selectedBrand.logoUrl} width={120} height={80} alt={selectedBrand.name} priority unoptimized className="mx-auto mb-6 max-h-20 w-auto object-contain" />
          <h1 className="mb-2 font-display text-4xl font-semibold tracking-tight text-primary">{selectedBrand.appName}</h1>
          <p className="text-on-surface-variant">Accedi per gestire presenze e risorse umane</p>
        </div>

        <div className="rounded-xl border border-outline-variant/30 bg-surface-container-lowest p-8 shadow-card md:p-10">
          {requiresTenantChoice ? (
            <div>
              <h2 className="font-display text-xl font-semibold text-on-surface">Scegli il tenant</h2>
              <p className="mt-2 text-sm text-on-surface-variant">Seleziona l’ambiente a cui vuoi accedere.</p>
              <div className="mt-5">
                <TenantSwitcher tenants={tenantChoices} value={selectedTenantId} onChange={setSelectedTenantId} disabled={loading} />
              </div>
              {error && <p role="alert" className="mt-4 text-sm font-medium text-error">{error}</p>}
              <button
                type="button"
                disabled={loading || !selectedTenantId}
                onClick={() => void handleTenantConfirm()}
                className="mt-6 flex min-h-11 w-full items-center justify-center gap-2 rounded-lg bg-primary px-6 py-3 font-semibold text-on-primary transition-colors hover:bg-primary-container focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {loading && <LoaderCircle className="h-5 w-5 animate-spin" aria-hidden="true" />}
                <span>{loading ? "Attivazione in corso…" : "Continua"}</span>
                {!loading && <LogIn className="h-5 w-5" aria-hidden="true" />}
              </button>
              <button
                type="button"
                disabled={loading}
                onClick={() => {
                  setRequiresTenantChoice(false);
                  setTenantChoices([]);
                  setError("");
                }}
                className="mt-3 min-h-11 w-full rounded-lg px-4 text-sm font-medium text-on-surface-variant hover:bg-surface-container-low focus-visible:outline-focus"
              >
                Torna alle credenziali
              </button>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-6">
              <div className="space-y-2">
                <label htmlFor="email" className="block text-sm font-medium text-on-surface">Email</label>
                <input
                  id="email"
                  name="email"
                  type="email"
                  inputMode="email"
                  autoComplete="email"
                  autoCapitalize="none"
                  spellCheck={false}
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                  placeholder="mario.rossi@azienda.it"
                  className="w-full rounded-lg border border-outline-variant/60 bg-surface-container-lowest px-4 py-3 text-on-surface transition-colors placeholder:text-on-surface-variant focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40"
                />
              </div>

              <div className="space-y-2">
                <label htmlFor="password" className="block text-sm font-medium text-on-surface">Password</label>
                <input
                  id="password"
                  name="password"
                  type="password"
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                  placeholder="••••••••"
                  className="w-full rounded-lg border border-outline-variant/60 bg-surface-container-lowest px-4 py-3 text-on-surface transition-colors placeholder:text-on-surface-variant focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40"
                />
              </div>

              {error && (
                <div role="alert" className="flex items-start gap-3 rounded-lg border-l-4 border-error bg-error-container/30 p-4">
                  <CircleAlert className="mt-0.5 h-5 w-5 shrink-0 text-error" aria-hidden="true" />
                  <p className="text-sm font-medium text-on-error-container">{error}</p>
                </div>
              )}

              <button
                type="submit"
                disabled={loading}
                className="flex min-h-11 w-full items-center justify-center gap-2 rounded-lg bg-primary px-6 py-3 font-semibold text-on-primary transition-colors hover:bg-primary-container focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {loading && <LoaderCircle className="h-5 w-5 animate-spin" aria-hidden="true" />}
                <span>{loading ? "Accesso in corso…" : "Accedi"}</span>
                {!loading && <LogIn className="h-5 w-5" aria-hidden="true" />}
              </button>
              <div className="text-center">
                <Link href={`/recover-password${requestedTenantSlug ? `?tenant=${encodeURIComponent(requestedTenantSlug)}` : ""}`} className="inline-flex min-h-11 items-center justify-center text-sm text-primary underline-offset-4 hover:underline focus-visible:outline-focus">Password dimenticata?</Link>
              </div>
            </form>
          )}

          {!requiresTenantChoice && (
            <div className="mt-8 border-t border-surface-container-high pt-6 text-center">
              <p className="text-sm text-on-surface-variant">
                Non hai un account?
                <Link href="/register" className="ml-1 font-semibold text-primary underline-offset-4 hover:underline">Registrati</Link>
              </p>
            </div>
          )}
        </div>

        <div className="mt-6 flex items-center justify-center gap-2 text-xs text-on-surface-variant">
          <Lock className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Connessione HTTPS / TLS</span>
        </div>
      </div>
    </main>
  );
}
