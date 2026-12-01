"use client";

import { useState } from "react";
import { signIn } from "next-auth/react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import Image from "next/image";
import { CircleAlert, LogIn, LoaderCircle, Lock } from "lucide-react";
import type { TenantBranding } from "@/types/tenant";
import { accentThemeVariables } from "@/lib/tenant-brand-theme";

export function LoginForm({ brand }: { brand: TenantBranding }) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const router = useRouter();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setLoading(true);

    const result = await signIn("credentials", {
      email,
      password,
      redirect: false,
    });

    setLoading(false);

    if (result?.error) {
      setError("Le credenziali inserite non sono valide.");
    } else {
      const sessionRes = await fetch("/api/auth/session");
      const session = await sessionRes.json();
      if (session?.user && !(session.user as { active?: boolean }).active) {
        setError("Il tuo account è in attesa di attivazione da parte dell'amministratore.");
        await fetch("/api/auth/signout", { method: "POST" });
        return;
      }
      router.push("/");
      router.refresh();
    }
  };

  return (
    <main id="main-content" className="flex min-h-dvh items-center justify-center bg-surface p-6" style={accentThemeVariables(brand.accentColor)}>
      <div className="w-full max-w-md">
        <div className="mb-8 text-center">
          <Image src={brand.logoUrl} width={120} height={80} alt={brand.name} priority className="mx-auto mb-6 max-h-20 w-auto object-contain" />
          <h1 className="mb-2 font-display text-4xl font-semibold tracking-tight text-primary">
            {brand.appName}
          </h1>
          <p className="text-on-surface-variant">Accedi per gestire presenze e risorse umane</p>
        </div>

        <div className="rounded-xl border border-outline-variant/30 bg-surface-container-lowest p-8 shadow-card md:p-10">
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
          </form>

          <div className="mt-8 border-t border-surface-container-high pt-6 text-center">
            <p className="text-sm text-on-surface-variant">
              Non hai un account?
              <Link href="/register" className="ml-1 font-semibold text-primary underline-offset-4 hover:underline">Registrati</Link>
            </p>
          </div>
        </div>

        <div className="mt-6 flex items-center justify-center gap-2 text-xs text-on-surface-variant">
          <Lock className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Connessione HTTPS / TLS</span>
        </div>
      </div>
    </main>
  );
}
