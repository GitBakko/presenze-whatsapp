"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { signOut, useSession } from "next-auth/react";
import { LoaderCircle } from "lucide-react";
import { accentThemeVariables } from "@/lib/tenant-brand-theme";
import type { TenantBranding } from "@/types/tenant";

export function ChangePasswordForm({ brand }: { brand: TenantBranding }) {
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const router = useRouter();
  const { update } = useSession();

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    setError("");
    if (password !== confirmPassword) {
      setError("Le due password non coincidono");
      return;
    }
    setLoading(true);
    try {
      const response = await fetch("/api/account/change-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ password, confirmPassword }),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.error || "Cambio password non riuscito");
      await update({ mustChangePassword: false });
      router.replace("/");
      router.refresh();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Cambio password non riuscito");
      setLoading(false);
    }
  };

  return (
    <main id="main-content" className="flex min-h-dvh items-center justify-center bg-surface p-6" style={accentThemeVariables(brand.accentColor)}>
      <div className="w-full max-w-md rounded-xl border border-outline-variant/30 bg-surface-container-lowest p-8 shadow-card">
        <h1 className="font-display text-3xl font-semibold tracking-tight text-primary">Scegli una nuova password</h1>
        <p className="mt-3 text-sm leading-6 text-on-surface-variant">La password temporanea è valida solo per questo accesso. Imposta subito la nuova password per continuare.</p>
        <form onSubmit={submit} className="mt-6 space-y-5">
          <div>
            <label htmlFor="new-password" className="block text-sm font-medium text-on-surface">Nuova password</label>
            <input id="new-password" name="new-password" type="password" autoComplete="new-password" required minLength={8} maxLength={128} value={password} onChange={(event) => setPassword(event.target.value)} className="mt-2 min-h-11 w-full rounded-lg border border-outline-variant/60 px-4 text-on-surface focus-visible:outline-focus" />
            <p className="mt-2 text-xs text-on-surface-variant">Da 8 a 128 caratteri</p>
          </div>
          <div>
            <label htmlFor="confirm-new-password" className="block text-sm font-medium text-on-surface">Conferma nuova password</label>
            <input id="confirm-new-password" name="confirm-new-password" type="password" autoComplete="new-password" required minLength={8} maxLength={128} value={confirmPassword} onChange={(event) => setConfirmPassword(event.target.value)} className="mt-2 min-h-11 w-full rounded-lg border border-outline-variant/60 px-4 text-on-surface focus-visible:outline-focus" />
          </div>
          {error && <p role="alert" className="text-sm font-medium text-error">{error}</p>}
          <button type="submit" disabled={loading} className="flex min-h-11 w-full items-center justify-center gap-2 rounded-lg bg-primary px-5 text-sm font-medium text-on-primary hover:bg-primary-container focus-visible:outline-focus disabled:opacity-50">
            {loading && <LoaderCircle className="h-4 w-4 animate-spin" aria-hidden="true" />}
            {loading ? "Salvataggio…" : "Salva e accedi"}
          </button>
          <button type="button" disabled={loading} onClick={() => signOut({ callbackUrl: "/login" })} className="min-h-11 w-full rounded-lg text-sm text-on-surface-variant hover:bg-surface-container-low focus-visible:outline-focus">Esci</button>
        </form>
      </div>
    </main>
  );
}
