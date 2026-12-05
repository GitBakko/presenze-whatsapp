"use client";

import { useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { LoaderCircle, Mail } from "lucide-react";
import { accentThemeVariables } from "@/lib/tenant-brand-theme";
import type { TenantBranding } from "@/types/tenant";

export function RecoveryForm({ brand, requestedTenantSlug = null }: { brand: TenantBranding; requestedTenantSlug?: string | null }) {
  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(false);
  const [completed, setCompleted] = useState(false);
  const [error, setError] = useState("");
  const loginHref = `/login${requestedTenantSlug ? `?tenant=${encodeURIComponent(requestedTenantSlug)}` : ""}`;

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    setLoading(true);
    setError("");
    try {
      const response = await fetch("/api/auth/recover-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email }),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.error || "Recupero non riuscito");
      setCompleted(true);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Recupero non riuscito");
    } finally {
      setLoading(false);
    }
  };

  return (
    <main id="main-content" className="flex min-h-dvh items-center justify-center bg-surface p-6" style={accentThemeVariables(brand.accentColor)}>
      <div className="w-full max-w-md">
        <div className="mb-8 text-center">
          <Image src={brand.logoUrl} width={120} height={80} alt={brand.name} priority unoptimized className="mx-auto mb-6 max-h-20 w-auto object-contain" />
          <h1 className="font-display text-3xl font-semibold tracking-tight text-primary">Recupero password</h1>
          <p className="mt-2 text-sm text-on-surface-variant">Ricevi una password temporanea da cambiare al primo accesso</p>
        </div>
        <div className="rounded-xl border border-outline-variant/30 bg-surface-container-lowest p-8 shadow-card">
          {completed ? (
            <div role="status" className="space-y-5 text-center">
              <Mail className="mx-auto h-6 w-6 text-primary" strokeWidth={1.5} aria-hidden="true" />
              <p className="text-sm leading-6 text-on-surface-variant">Se l’indirizzo è registrato, riceverai una password temporanea. Controlla anche la cartella spam.</p>
              <Link href={loginHref} className="inline-flex min-h-11 items-center justify-center rounded-lg bg-primary px-5 text-sm font-medium text-on-primary hover:bg-primary-container focus-visible:outline-focus">Torna al login</Link>
            </div>
          ) : (
            <form onSubmit={submit} className="space-y-5">
              <div>
                <label htmlFor="recovery-email" className="block text-sm font-medium text-on-surface">Email</label>
                <input id="recovery-email" name="email" type="email" inputMode="email" autoComplete="email" autoCapitalize="none" spellCheck={false} required value={email} onChange={(event) => setEmail(event.target.value)} className="mt-2 min-h-11 w-full rounded-lg border border-outline-variant/60 px-4 text-on-surface focus-visible:outline-focus" />
              </div>
              {error && <p role="alert" className="text-sm font-medium text-error">{error}</p>}
              <button type="submit" disabled={loading} className="flex min-h-11 w-full items-center justify-center gap-2 rounded-lg bg-primary px-5 text-sm font-medium text-on-primary hover:bg-primary-container focus-visible:outline-focus disabled:opacity-50">
                {loading && <LoaderCircle className="h-4 w-4 animate-spin" aria-hidden="true" />}
                {loading ? "Invio in corso…" : "Invia password temporanea"}
              </button>
              <Link href={loginHref} className="flex min-h-11 items-center justify-center text-sm text-primary hover:underline focus-visible:outline-focus">Torna al login</Link>
            </form>
          )}
        </div>
      </div>
    </main>
  );
}
