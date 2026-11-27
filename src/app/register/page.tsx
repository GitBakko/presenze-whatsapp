"use client";

import { useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { CircleAlert, Info, ArrowRight, CheckCircle2, LoaderCircle } from "lucide-react";
import logoDarkSrc from "@/../public/logo-dark.svg";

export default function RegisterPage() {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [success, setSuccess] = useState(false);
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setLoading(true);

    const res = await fetch("/api/register", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name, email, password }),
    });

    const data = await res.json();
    setLoading(false);

    if (!res.ok) {
      setError(data.error || "Errore durante la registrazione");
      return;
    }

    setSuccess(true);
  };

  return (
    <div className="flex min-h-dvh items-center justify-center bg-surface p-6">
      <main id="main-content" className="flex w-full max-w-md flex-col items-center">
        <div className="mb-8 text-center">
          <Image src={logoDarkSrc} width={120} height={80} alt="ePartner" priority className="mx-auto mb-6" />
          <h1 className="font-display text-4xl font-semibold tracking-tight text-primary">ePartner HR</h1>
          <p className="mt-2 text-sm text-on-surface-variant">Crea il tuo account per iniziare</p>
        </div>

        {success ? (
          <div className="rounded-xl border border-outline-variant/30 bg-surface-container-lowest p-8 text-center shadow-card lg:p-10">
            <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-success-container">
              <CheckCircle2 className="h-8 w-8 text-success" aria-hidden="true" />
            </div>
            <h2 className="font-display text-xl font-semibold text-on-surface">Registrazione completata</h2>
            <p className="mt-3 text-sm text-on-surface-variant">
              Il tuo account è stato creato ma è in <strong>attesa di attivazione</strong>.<br />
              L&apos;amministratore HR lo attiverà e lo assocerà al tuo profilo dipendente.<br />
              Riceverai una notifica via email e/o Telegram quando sarà attivo.
            </p>
            <Link
              href="/login"
              className="mt-6 inline-flex min-h-11 items-center gap-2 rounded-lg bg-primary px-6 py-3 font-semibold text-on-primary transition-colors hover:bg-primary-container focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40"
            >
              Vai al login
            </Link>
          </div>
        ) : (
          <div className="rounded-xl border border-outline-variant/30 bg-surface-container-lowest p-8 shadow-card lg:p-10">
            <form onSubmit={handleSubmit} className="space-y-6">
              {error && (
                <div role="alert" className="flex items-start gap-3 rounded-lg border-l-4 border-error bg-error-container/30 p-4">
                  <CircleAlert className="mt-0.5 h-5 w-5 shrink-0 text-error" aria-hidden="true" />
                  <p className="text-sm font-medium text-on-error-container">{error}</p>
                </div>
              )}

              <div className="space-y-2">
                <label htmlFor="name" className="block text-sm font-medium text-on-surface">
                  Nome completo
                </label>
                <input
                  id="name"
                  name="name"
                  type="text"
                  autoComplete="name"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  required
                  placeholder="Mario Rossi"
                  className="w-full rounded-lg border border-outline-variant/60 bg-surface-container-lowest px-4 py-3 text-on-surface transition-colors placeholder:text-on-surface-variant focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40"
                />
              </div>

              <div className="space-y-2">
                <label htmlFor="reg-email" className="block text-sm font-medium text-on-surface">
                  Email
                </label>
                <input
                  id="reg-email"
                  name="email"
                  type="email"
                  inputMode="email"
                  autoComplete="email"
                  autoCapitalize="none"
                  spellCheck={false}
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                  placeholder="mario@enterprise.it"
                  className="w-full rounded-lg border border-outline-variant/60 bg-surface-container-lowest px-4 py-3 text-on-surface transition-colors placeholder:text-on-surface-variant focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40"
                />
              </div>

              <div className="space-y-2">
                <label htmlFor="reg-password" className="block text-sm font-medium text-on-surface">
                  Password
                </label>
                <input
                  id="reg-password"
                  name="password"
                  type="password"
                  autoComplete="new-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                  minLength={6}
                  placeholder="••••••••"
                  className="w-full rounded-lg border border-outline-variant/60 bg-surface-container-lowest px-4 py-3 text-on-surface transition-colors placeholder:text-on-surface-variant focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40"
                />
              </div>

              <p className="flex items-start gap-2 text-xs text-on-surface-variant">
                <Info className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                Usa il tuo indirizzo email aziendale @epartner.it
              </p>

              <button
                type="submit"
                disabled={loading}
                className="flex min-h-11 w-full items-center justify-center gap-2 rounded-lg bg-primary px-6 py-3 font-semibold text-on-primary transition-colors hover:bg-primary-container focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {loading && <LoaderCircle className="h-5 w-5 animate-spin" aria-hidden="true" />}
                {loading ? "Registrazione in corso…" : "Registrati"}
                {!loading && <ArrowRight className="h-5 w-5" aria-hidden="true" />}
              </button>
            </form>
          </div>
        )}

        <p className="mt-6 text-sm text-on-surface-variant">
          Hai già un account?
          <Link href="/login" className="ml-1 font-semibold text-primary underline-offset-4 hover:underline">
            Accedi
          </Link>
        </p>
      </main>
    </div>
  );
}
