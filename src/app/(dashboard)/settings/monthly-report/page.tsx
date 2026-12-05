"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { toast } from "sonner";
import { FileSpreadsheet } from "lucide-react";
import { useConfirm } from "@/components/ConfirmProvider";
import { StatusBadge } from "@/components/StatusBadge";
import { PageTitle } from "@/components/PageTitle";

interface Recipient {
  id: string;
  email: string;
  name: string;
  deliveredThisMonth: boolean;
  lastAttemptAt: string | null;
  lastSuccessAt: string | null;
  lastError: string | null;
}

function formatDate(value: string | null): string {
  return value ? new Date(value).toLocaleString("it-IT") : "Mai";
}

export default function MonthlyReportSettingsPage() {
  const confirm = useConfirm();
  const [day, setDay] = useState(5);
  const [enabled, setEnabled] = useState(true);
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [recipients, setRecipients] = useState<Recipient[]>([]);
  const [retryingId, setRetryingId] = useState<string | null>(null);

  useEffect(() => {
    fetch("/api/settings/monthly-report")
      .then((r) => r.json())
      .then((data: { day: number; enabled: boolean; recipients: Recipient[] }) => {
        setDay(data.day);
        setEnabled(data.enabled);
        setRecipients(data.recipients);
      })
      .catch(() => toast.error("Errore caricamento configurazione"))
      .finally(() => setLoading(false));
  }, []);

  async function handleSave() {
    const res = await fetch("/api/settings/monthly-report", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ day, enabled }),
    });
    if (res.ok) toast.success("Configurazione salvata");
    else toast.error("Errore nel salvataggio");
  }

  async function handleSendNow() {
    const ok = await confirm({
      title: "Invia report ora",
      message:
        "Genera e invia il foglio presenze del mese precedente a tutti gli amministratori abilitati. Procedere?",
      confirmLabel: "Invia ora",
    });
    if (!ok) return;
    setSending(true);
    try {
      const res = await fetch("/api/settings/monthly-report/send-now", {
        method: "POST",
      });
      const data = await res.json();
      if (res.ok) toast.success(`Report inviato a ${data.sentTo} amministratori`);
      else toast.error(data.error ?? "Errore invio report");
      const refreshed = await fetch("/api/settings/monthly-report");
      if (refreshed.ok) {
        const updated = await refreshed.json();
        setRecipients(updated.recipients);
      }
    } finally {
      setSending(false);
    }
  }

  async function handleRetry(userId: string) {
    setRetryingId(userId);
    try {
      const res = await fetch("/api/settings/monthly-report/retry", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ userId }),
      });
      const data = await res.json();
      if (res.ok && data.sentTo === 1) {
        toast.success("Report inviato al destinatario");
      } else {
        toast.error(data.error ?? "Invio non riuscito");
      }
      const refreshed = await fetch("/api/settings/monthly-report");
      if (refreshed.ok) {
        const updated = await refreshed.json();
        setRecipients(updated.recipients);
      }
    } finally {
      setRetryingId(null);
    }
  }

  if (loading)
    return <p className="p-6 text-sm text-on-surface-variant">Caricamento…</p>;

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-2">
        <Link
          href="/settings"
          className="text-sm text-primary hover:text-primary-container"
        >
          ← Impostazioni
        </Link>
      </div>

      <PageTitle icon={FileSpreadsheet}>Report automatico presenze</PageTitle>
      <p className="text-sm text-on-surface-variant">
        Invia automaticamente il foglio presenze del mese precedente agli
        amministratori abilitati, il giorno scelto di ogni mese.
      </p>

      <div className="rounded-xl border border-outline-variant/30 bg-surface-container-lowest p-5 shadow-card space-y-4">
        <div className="flex items-center justify-between">
          <label
            htmlFor="enabled"
            className="text-sm font-semibold text-on-surface"
          >
            Invio automatico attivo
          </label>
          <input
            id="enabled"
            type="checkbox"
            checked={enabled}
            onChange={(e) => setEnabled(e.target.checked)}
            className="h-5 w-5 rounded border-outline-variant text-primary focus-visible:ring-2 focus-visible:ring-primary/40"
          />
        </div>
        <div>
          <label
            htmlFor="day"
            className="block text-sm font-semibold text-on-surface mb-1"
          >
            Giorno del mese
          </label>
          <input
            id="day"
            type="number"
            min={1}
            max={28}
            value={day}
            onChange={(e) =>
              setDay(Math.max(1, Math.min(28, parseInt(e.target.value) || 1)))
            }
            className="w-24 rounded-lg border border-outline-variant/40 bg-surface-container-lowest px-3 py-2 text-sm text-on-surface focus:border-primary focus-visible:ring-2 focus-visible:ring-primary/40"
          />
          <p className="mt-1 text-xs text-on-surface-variant">
            Il report del mese precedente verrà generato e inviato il giorno
            indicato.
          </p>
        </div>
        <button
          onClick={handleSave}
          className="rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-on-primary hover:bg-primary-container shadow-card transition-shadow hover:shadow-elevated"
        >
          Salva
        </button>
      </div>

      <div className="rounded-xl border border-outline-variant/30 bg-surface-container-lowest p-5 shadow-card space-y-3">
        <h3 className="text-sm font-semibold text-on-surface">Test invio</h3>
        <p className="text-xs text-on-surface-variant">
          Genera e invia il report del mese precedente a tutti gli admin
          abilitati. Utile per verificare che email e allegato funzionino
          correttamente.
        </p>
        <button
          onClick={handleSendNow}
          disabled={sending}
          className="rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-on-primary hover:bg-primary-container shadow-card transition-shadow hover:shadow-elevated disabled:cursor-not-allowed disabled:opacity-50"
        >
          {sending ? "Invio in corso…" : "Invia ora"}
        </button>
      </div>

      <section aria-labelledby="delivery-history-title" className="space-y-3">
        <h2 id="delivery-history-title" className="text-lg font-semibold text-on-surface">Consegne per destinatario</h2>
        {recipients.length === 0 ? (
          <p className="text-sm text-on-surface-variant">Nessun amministratore abilitato alla ricezione nel tenant attivo.</p>
        ) : (
          <div className="overflow-x-auto rounded-lg bg-surface-container-lowest shadow-card">
            <table className="w-full min-w-[720px] text-left text-sm">
              <thead className="bg-surface-container-low text-xs text-on-surface-variant">
                <tr>
                  <th className="px-4 py-2">Destinatario</th>
                  <th className="px-4 py-2">Ultimo tentativo</th>
                  <th className="px-4 py-2">Ultima consegna</th>
                  <th className="px-4 py-2">Stato</th>
                  <th className="px-4 py-2 text-right">Azione</th>
                </tr>
              </thead>
              <tbody>
                {recipients.map((recipient) => (
                  <tr key={recipient.id} className="border-t border-surface-container">
                    <td className="px-4 py-3">
                      <div className="font-medium text-on-surface">{recipient.name}</div>
                      <div className="break-all text-xs text-on-surface-variant">{recipient.email}</div>
                    </td>
                    <td className="px-4 py-3 text-on-surface-variant">{formatDate(recipient.lastAttemptAt)}</td>
                    <td className="px-4 py-3 text-on-surface-variant">{formatDate(recipient.lastSuccessAt)}</td>
                    <td className="px-4 py-3">
                      <StatusBadge kind={recipient.deliveredThisMonth ? "success" : recipient.lastError ? "error" : "neutral"}>
                        {recipient.deliveredThisMonth ? "Consegnato questo mese" : recipient.lastError ? "Invio non riuscito" : "In attesa"}
                      </StatusBadge>
                    </td>
                    <td className="px-4 py-3 text-right">
                      <button
                        type="button"
                        onClick={() => handleRetry(recipient.id)}
                        disabled={retryingId !== null}
                        className="min-h-11 rounded-lg border border-outline-variant/40 px-3 text-sm font-medium text-primary hover:bg-surface-container-low focus-visible:outline-focus disabled:opacity-50"
                      >
                        {retryingId === recipient.id ? "Invio…" : "Riprova"}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
