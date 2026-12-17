"use client";

import { useCallback, useEffect, useState } from "react";
import { useSession } from "next-auth/react";
import { Clock, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { PageTitle } from "@/components/PageTitle";
import { StatusBadge } from "@/components/StatusBadge";
import { useConfirm } from "@/components/ConfirmProvider";
import { planDayBatch, type ExistingRecord, type SubmittedRecord } from "@/lib/attendance/review-day";
import { formatDateIt, formatDateTimeIt } from "@/lib/date-utils";
import { todayRome } from "@/lib/tz";

interface Correction {
  id: string;
  employeeId: string;
  employeeName: string;
  date: string;
  reason: string;
  originalRecords: ExistingRecord[];
  proposedRecords: SubmittedRecord[];
  status: "PENDING" | "APPROVED" | "REJECTED";
  reviewNotes: string | null;
  requestedBy: { id: string; name: string };
  reviewedBy: { id: string; name: string } | null;
  createdAt: string;
  reviewedAt: string | null;
}

const TYPE_LABELS: Record<string, string> = {
  ENTRY: "Entrata",
  EXIT: "Uscita",
  PAUSE_START: "Inizio pausa",
  PAUSE_END: "Fine pausa",
  OVERTIME_START: "Inizio straordinario",
  OVERTIME_END: "Fine straordinario",
};

const inputClass = "min-h-11 rounded-lg border border-outline-variant/40 bg-surface-container-lowest px-3 text-sm text-on-surface focus-visible:ring-2 focus-visible:ring-primary/40";

function statusBadge(status: Correction["status"]) {
  if (status === "PENDING") return <StatusBadge kind="warning">In attesa</StatusBadge>;
  return <StatusBadge kind={status === "APPROVED" ? "success" : "error"}>{status === "APPROVED" ? "Approvata" : "Rifiutata"}</StatusBadge>;
}

function DiffList({ original, proposed }: { original: ExistingRecord[]; proposed: SubmittedRecord[] }) {
  const plan = planDayBatch(original, proposed);
  const originalById = new Map(original.map((record) => [record.id, record]));
  const items = [
    ...plan.toCreate.map((record) => `Aggiungi ${TYPE_LABELS[record.type]} ${record.declaredTime}`),
    ...plan.toUpdate.map((record) => {
      const before = originalById.get(record.id)!;
      return `${TYPE_LABELS[before.type]} ${before.declaredTime} → ${TYPE_LABELS[record.type]} ${record.declaredTime}`;
    }),
    ...plan.toDelete.map((id) => {
      const record = originalById.get(id)!;
      return `Elimina ${TYPE_LABELS[record.type]} ${record.declaredTime}`;
    }),
  ];
  if (items.length === 0) return <p className="text-sm text-on-surface-variant">Nessuna modifica</p>;
  return <ul className="list-disc space-y-1 pl-5 text-sm text-on-surface">{items.map((item, index) => <li key={`${index}-${item}`}>{item}</li>)}</ul>;
}

export default function CorrectionsPage() {
  const { data: session, status: sessionStatus } = useSession();
  const confirm = useConfirm();
  const isAdmin = session?.user.role === "ADMIN";
  const [requests, setRequests] = useState<Correction[]>([]);
  const [date, setDate] = useState(todayRome());
  const [reason, setReason] = useState("");
  const [original, setOriginal] = useState<ExistingRecord[]>([]);
  const [proposed, setProposed] = useState<SubmittedRecord[]>([]);
  const [notes, setNotes] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);

  const loadRequests = useCallback(async () => {
    const res = await fetch("/api/attendance-corrections");
    if (!res.ok) {
      toast.error("Errore caricamento richieste di rettifica");
      return;
    }
    setRequests(await res.json());
  }, []);

  useEffect(() => {
    if (sessionStatus !== "authenticated") return;
    setLoading(true);
    loadRequests().finally(() => setLoading(false));
  }, [sessionStatus, loadRequests]);

  useEffect(() => {
    if (sessionStatus !== "authenticated" || isAdmin || !date) return;
    fetch(`/api/records?from=${date}&to=${date}`)
      .then((res) => res.ok ? res.json() : Promise.reject(new Error("records")))
      .then((items: { id: string; type: string; declaredTime: string }[]) => {
        const rows = items.map(({ id, type, declaredTime }) => ({ id, type, declaredTime }));
        setOriginal(rows);
        setProposed(rows);
      })
      .catch(() => toast.error("Errore caricamento timbrature del giorno"));
  }, [sessionStatus, isAdmin, date]);

  async function submitRequest(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    try {
      const res = await fetch("/api/attendance-corrections", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ date, reason, proposedRecords: proposed }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error ?? "Richiesta non valida");
        return;
      }
      toast.success("Richiesta di rettifica inviata");
      setReason("");
      await loadRequests();
    } finally {
      setBusy(false);
    }
  }

  async function review(request: Correction, decision: "APPROVED" | "REJECTED") {
    const approved = decision === "APPROVED";
    const ok = await confirm({
      title: approved ? "Approva rettifica" : "Rifiuta rettifica",
      message: approved
        ? `Applicare le modifiche proposte per ${request.employeeName} il ${formatDateIt(request.date)}?`
        : `Rifiutare la richiesta di ${request.employeeName} senza modificare le timbrature?`,
      confirmLabel: approved ? "Approva e applica" : "Rifiuta richiesta",
      danger: !approved,
    });
    if (!ok) return;
    setBusy(true);
    try {
      const res = await fetch(`/api/attendance-corrections/${request.id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ decision, reviewNotes: notes[request.id] || undefined }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error ?? "Revisione non riuscita");
        return;
      }
      toast.success(approved ? "Rettifica approvata e applicata" : "Richiesta rifiutata");
      await loadRequests();
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-6">
      <PageTitle icon={Clock}>Rettifiche timbrature</PageTitle>
      <p className="text-sm text-on-surface-variant">
        {isAdmin
          ? "Esamina le proposte dei dipendenti. Solo l’approvazione modifica le timbrature e genera il relativo audit."
          : "Proponi le correzioni di un giorno. Le timbrature restano invariate finché un amministratore non approva la richiesta."}
      </p>

      {!isAdmin && sessionStatus === "authenticated" && (
        <form onSubmit={submitRequest} className="space-y-4 rounded-xl border border-outline-variant/30 bg-surface-container-lowest p-4 shadow-card sm:p-5">
          <h2 className="text-base font-semibold text-on-surface">Nuova richiesta</h2>
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="text-sm font-medium text-on-surface">
              Giorno
              <input type="date" name="date" max={todayRome()} required value={date} onChange={(event) => setDate(event.target.value)} className={`${inputClass} mt-1 w-full`} />
            </label>
            <label className="text-sm font-medium text-on-surface sm:col-span-2">
              Motivazione
              <textarea name="reason" required minLength={5} maxLength={2000} value={reason} onChange={(event) => setReason(event.target.value)} className="mt-1 min-h-24 w-full rounded-lg border border-outline-variant/40 bg-surface-container-lowest px-3 py-2 text-sm focus-visible:ring-2 focus-visible:ring-primary/40" />
            </label>
          </div>

          <div className="space-y-3" aria-label="Timbrature proposte">
            {proposed.length === 0 && <p className="text-sm text-on-surface-variant">Nessuna timbratura presente. Aggiungi quelle che dovrebbero risultare nel giorno.</p>}
            {proposed.map((record, index) => (
              <div key={record.id ?? `new-${index}`} className="grid grid-cols-[minmax(0,1fr)_110px_44px] items-end gap-2 sm:max-w-xl">
                <label className="text-xs font-medium text-on-surface-variant">
                  Tipo
                  <select aria-label={`Tipo timbratura ${index + 1}`} value={record.type} onChange={(event) => setProposed((rows) => rows.map((row, i) => i === index ? { ...row, type: event.target.value } : row))} className={`${inputClass} mt-1 w-full`}>
                    {Object.entries(TYPE_LABELS).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
                  </select>
                </label>
                <label className="text-xs font-medium text-on-surface-variant">
                  Ora
                  <input type="time" required aria-label={`Orario timbratura ${index + 1}`} value={record.declaredTime} onChange={(event) => setProposed((rows) => rows.map((row, i) => i === index ? { ...row, declaredTime: event.target.value } : row))} className={`${inputClass} mt-1 w-full`} />
                </label>
                <button type="button" aria-label={`Rimuovi timbratura ${index + 1}`} onClick={() => setProposed((rows) => rows.filter((_, i) => i !== index))} className="flex h-11 w-11 items-center justify-center rounded-lg text-error hover:bg-error-container focus-visible:ring-2 focus-visible:ring-primary/40">
                  <Trash2 className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" />
                </button>
              </div>
            ))}
          </div>
          <button type="button" onClick={() => setProposed((rows) => [...rows, { type: "ENTRY", declaredTime: "09:00" }])} className="min-h-11 rounded-lg border border-outline-variant/40 px-3 text-sm font-medium text-primary hover:bg-surface-container-low focus-visible:ring-2 focus-visible:ring-primary/40">
            <Plus className="mr-1 inline h-4 w-4" strokeWidth={1.5} aria-hidden="true" /> Aggiungi timbratura
          </button>

          <div className="rounded-lg bg-surface-container-low p-4">
            <h3 className="mb-2 text-sm font-semibold text-on-surface">Modifiche proposte</h3>
            <DiffList original={original} proposed={proposed} />
          </div>
          <button type="submit" disabled={busy} className="min-h-11 rounded-lg bg-primary px-5 text-sm font-semibold text-on-primary hover:bg-primary-container focus-visible:ring-2 focus-visible:ring-primary/40 disabled:opacity-60">
            {busy ? "Invio…" : "Invia richiesta"}
          </button>
        </form>
      )}

      <section className="space-y-3" aria-labelledby="requests-title">
        <h2 id="requests-title" className="text-lg font-semibold text-on-surface">{isAdmin ? "Richieste dei dipendenti" : "Le mie richieste"}</h2>
        {loading && <p className="text-sm text-on-surface-variant">Caricamento…</p>}
        {!loading && requests.length === 0 && <p className="rounded-lg bg-surface-container-low p-4 text-sm text-on-surface-variant">Nessuna richiesta di rettifica</p>}
        <div className="space-y-4">
          {requests.map((request) => (
            <article key={request.id} className="space-y-4 rounded-xl border border-outline-variant/30 bg-surface-container-lowest p-4 shadow-card sm:p-5">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0">
                  <h3 className="break-words text-base font-semibold text-on-surface">{isAdmin ? `${request.employeeName} · ` : ""}{formatDateIt(request.date)}</h3>
                  <p className="mt-1 text-xs text-on-surface-variant">Inviata da {request.requestedBy.name} · {formatDateTimeIt(request.createdAt)}</p>
                </div>
                {statusBadge(request.status)}
              </div>
              <div>
                <h4 className="text-sm font-semibold text-on-surface">Motivazione</h4>
                <p className="mt-1 whitespace-pre-wrap break-words text-sm text-on-surface-variant">{request.reason}</p>
              </div>
              <div>
                <h4 className="mb-2 text-sm font-semibold text-on-surface">Differenze</h4>
                <DiffList original={request.originalRecords} proposed={request.proposedRecords} />
              </div>
              {isAdmin && request.status === "PENDING" && (
                <div className="space-y-3 border-t border-surface-container pt-4">
                  <label className="block text-sm font-medium text-on-surface">
                    Note di revisione
                    <textarea value={notes[request.id] ?? ""} onChange={(event) => setNotes((current) => ({ ...current, [request.id]: event.target.value }))} className="mt-1 min-h-20 w-full rounded-lg border border-outline-variant/40 px-3 py-2 text-sm focus-visible:ring-2 focus-visible:ring-primary/40" />
                  </label>
                  <div className="flex flex-wrap gap-3">
                    <button type="button" disabled={busy} onClick={() => review(request, "APPROVED")} className="min-h-11 rounded-lg bg-primary px-4 text-sm font-semibold text-on-primary hover:bg-primary-container disabled:opacity-60">Approva e applica</button>
                    <button type="button" disabled={busy} onClick={() => review(request, "REJECTED")} className="min-h-11 rounded-lg border border-error/40 px-4 text-sm font-semibold text-error hover:bg-error-container disabled:opacity-60">Rifiuta</button>
                  </div>
                </div>
              )}
              {request.reviewedAt && (
                <p className="border-t border-surface-container pt-3 text-xs text-on-surface-variant">
                  Revisionata da {request.reviewedBy?.name} · {formatDateTimeIt(request.reviewedAt)}
                  {request.reviewNotes && <span className="mt-1 block whitespace-pre-wrap break-words text-sm">{request.reviewNotes}</span>}
                </p>
              )}
            </article>
          ))}
        </div>
      </section>
    </div>
  );
}
