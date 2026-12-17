"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { toast } from "sonner";
import {
  FileSpreadsheet,
  FileText,
  Upload,
} from "lucide-react";
import { useConfirm } from "@/components/ConfirmProvider";
import { InfoBanner } from "@/components/InfoBanner";
import { PageTitle } from "@/components/PageTitle";
import type { PayrollProfile } from "@/lib/payroll-profile";

interface DiffPair {
  currentRemaining: number;
  newRemaining: number;
  currentCarryOver: number;
  newCarryOver: number;
  currentAdjust: number;
  newAdjust: number;
}

interface PreviewRow {
  matricola: string;
  cognomePdf: string;
  nomePdf: string;
  matched: boolean;
  employeeId: string | null;
  employeeDisplayName: string | null;
  vacation: DiffPair;
  rol: DiffPair;
  warnings: string[];
}

interface PreviewResponse {
  year: number;
  sourceMonthLabel: string;
  fileHash: string;
  profileId: string;
  profileName: string;
  alreadyImported: { importId: string; createdAt: string } | null;
  rows: PreviewRow[];
  orphans: { employeeId: string; displayName: string }[];
}

interface AvailableEmployee {
  id: string;
  displayName: string;
}

export default function PayrollImportPage() {
  const router = useRouter();
  const confirm = useConfirm();
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<PreviewResponse | null>(null);
  const [available, setAvailable] = useState<AvailableEmployee[]>([]);
  const [busy, setBusy] = useState(false);
  const [dragOver, setDragOver] = useState(false);
  const [profiles, setProfiles] = useState<PayrollProfile[]>([]);
  const [profilesLoaded, setProfilesLoaded] = useState(false);
  const [selectedProfileId, setSelectedProfileId] = useState("");

  useEffect(() => {
    fetch("/api/settings/payroll-import/profiles")
      .then((res) => res.ok ? res.json() : Promise.reject(new Error("profiles")))
      .then((items: PayrollProfile[]) => {
        setProfiles(items);
        setSelectedProfileId(items.find((item) => item.isDefault)?.id ?? items[0]?.id ?? "");
      })
      .catch(() => toast.error("Errore caricamento profili di import"))
      .finally(() => setProfilesLoaded(true));
  }, []);

  async function loadAvailableEmployees() {
    const res = await fetch("/api/employees?withoutPayrollId=1");
    if (res.ok) {
      const data = await res.json();
      setAvailable(
        (data as { id: string; displayName?: string; name: string }[]).map(
          (e) => ({ id: e.id, displayName: e.displayName ?? e.name })
        )
      );
    }
  }

  async function runPreview(f: File, profileId = selectedProfileId) {
    if (!profileId) {
      toast.error("Crea un profilo di import per il tenant attivo prima di caricare il PDF");
      return;
    }
    setBusy(true);
    setPreview(null);
    try {
      const fd = new FormData();
      fd.append("file", f);
      if (profileId) fd.append("profileId", profileId);
      const res = await fetch("/api/settings/payroll-import/preview", {
        method: "POST",
        body: fd,
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error ?? "Errore preview", { description: data.hint });
        return;
      }
      setPreview(data);
      await loadAvailableEmployees();
    } finally {
      setBusy(false);
    }
  }

  const handleFile = useCallback(
    (f: File | null) => {
      setFile(f);
      if (f) void runPreview(f);
    },
    // runPreview depends on stable setters and the selected profile
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [selectedProfileId]
  );

  const onDrop = useCallback(
    (e: React.DragEvent) => {
      e.preventDefault();
      setDragOver(false);
      if (busy) return;
      if (!selectedProfileId) {
        toast.error("Crea un profilo di import per il tenant attivo");
        return;
      }
      const f = e.dataTransfer.files[0];
      if (!f) return;
      if (!f.name.toLowerCase().endsWith(".pdf")) {
        toast.error("Il file deve essere un PDF");
        return;
      }
      handleFile(f);
    },
    [handleFile, busy, selectedProfileId]
  );

  async function associate(matricola: string, employeeId: string) {
    if (!employeeId) return;
    const fd = new FormData();
    fd.append("payrollId", matricola);
    const res = await fetch(`/api/employees/${employeeId}`, {
      method: "PUT",
      body: fd,
    });
    if (!res.ok) {
      const data = await res.json().catch(() => ({}));
      toast.error(data.error ?? "Errore associazione");
      return;
    }
    toast.success(`Matricola ${matricola} associata`);
    if (file) await runPreview(file);
  }

  async function handleConfirm() {
    if (!file || !preview) return;

    let ok: boolean;
    if (preview.alreadyImported) {
      ok = await confirm({
        title: "File già importato",
        message: (
          <>
            Questo tabulato è già stato importato il{" "}
            <strong>
              {new Date(preview.alreadyImported.createdAt).toLocaleString(
                "it-IT"
              )}
            </strong>
            . Procedere comunque con un nuovo import?
          </>
        ),
        confirmLabel: "Re-importa",
        danger: true,
      });
    } else {
      const n = preview.rows.filter((r) => r.matched).length;
      ok = await confirm({
        title: "Conferma import",
        message: (
          <>
            Verranno aggiornati i saldi ferie e ROL di{" "}
            <strong>{n} dipendenti</strong> per l&apos;anno{" "}
            <strong>{preview.year}</strong>. L&apos;operazione è tracciata
            nello storico e reversibile solo tramite nuovo import o modifica
            manuale dei saldi.
          </>
        ),
        confirmLabel: "Conferma import",
      });
    }
    if (!ok) return;

    setBusy(true);
    try {
      const fd = new FormData();
      fd.append("file", file);
      fd.append("confirmHash", preview.fileHash);
      fd.append("profileId", preview.profileId);
      const res = await fetch("/api/settings/payroll-import/confirm", {
        method: "POST",
        body: fd,
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error ?? "Errore conferma");
        return;
      }
      toast.success(
        `Import completato: ${data.matched} dipendenti aggiornati`
      );
      router.push(`/settings/payroll-import/history/${data.importId}`);
    } finally {
      setBusy(false);
    }
  }

  const unmatchedCount = preview?.rows.filter((r) => !r.matched).length ?? 0;
  const matchedCount = preview?.rows.filter((r) => r.matched).length ?? 0;
  const canConfirm = preview !== null && unmatchedCount === 0 && !busy;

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

      <div className="flex items-center justify-between gap-4">
        <PageTitle icon={FileSpreadsheet}>Import tabulato paghe</PageTitle>
        <div className="flex flex-wrap gap-4 text-sm font-semibold text-primary">
          <Link href="/settings/payroll-import/profiles" className="hover:text-primary-container">
            Profili import
          </Link>
          <Link href="/settings/payroll-import/history" className="hover:text-primary-container">
            Storico import →
          </Link>
        </div>
      </div>
      <p className="text-sm text-on-surface-variant">
        Importa il tabulato mensile di ferie, festività soppresse e permessi
        dal consulente paghe per riallineare automaticamente i saldi in
        piattaforma. I valori del PDF diventano la fonte di verità per i
        residui.
      </p>

      <section className="rounded-xl border border-outline-variant/30 bg-surface-container-lowest p-4 shadow-card">
        <label htmlFor="payroll-profile" className="block text-sm font-semibold text-on-surface">
          Profilo di parsing
        </label>
        <p className="mt-1 text-xs text-on-surface-variant">
          Determina azienda, intestazione, righe, categorie e formato numerico del tabulato
        </p>
        <select
          id="payroll-profile"
          name="profileId"
          autoComplete="off"
          value={selectedProfileId}
          disabled={busy || !profilesLoaded || profiles.length === 0}
          onChange={(e) => {
            const profileId = e.target.value;
            setSelectedProfileId(profileId);
            setPreview(null);
            if (file) void runPreview(file, profileId);
          }}
          className="mt-3 min-h-11 w-full rounded-lg border border-outline-variant/40 bg-surface-container-lowest px-3 text-sm text-on-surface focus-visible:ring-2 focus-visible:ring-primary/40 disabled:opacity-60 sm:max-w-lg"
        >
          {!profilesLoaded && <option value="">Caricamento profili…</option>}
          {profilesLoaded && profiles.length === 0 && <option value="">Nessun profilo disponibile</option>}
          {profiles.map((profile) => (
            <option key={profile.id} value={profile.id}>
              {profile.name}{profile.isDefault ? " · predefinito" : ""}
            </option>
          ))}
        </select>
        {profilesLoaded && profiles.length === 0 && (
          <p className="mt-3 text-sm text-on-surface-variant">
            Il tenant non ha ancora un profilo. <Link href="/settings/payroll-import/profiles" className="font-semibold text-primary hover:text-primary-container">Crea il primo profilo</Link> prima di caricare un PDF.
          </p>
        )}
      </section>

      {/* Dropzone */}
      <section className="space-y-3">
        <div
          onDragOver={(e) => {
            e.preventDefault();
            if (!busy) setDragOver(true);
          }}
          onDragLeave={() => setDragOver(false)}
          onDrop={onDrop}
          className={`flex flex-col items-center justify-center rounded-xl border-2 border-dashed px-6 py-10 text-center transition-colors ${
            busy
              ? "border-outline-variant bg-surface-container-low opacity-60"
              : dragOver
              ? "border-primary bg-primary-fixed/10"
              : "border-outline-variant bg-surface-container-low hover:border-outline hover:bg-surface-container"
          }`}
        >
          <Upload
            className="mb-3 h-12 w-12 text-primary"
            strokeWidth={1.5}
          />
          <p className="text-base font-medium text-on-surface">
            Trascina qui il tabulato PDF del consulente paghe
          </p>
          <p className="mt-1 text-xs text-on-surface-variant">oppure</p>
          <label className="mt-3 cursor-pointer rounded-lg bg-surface-container-lowest px-4 py-2 text-sm font-medium text-primary shadow-card transition-shadow hover:shadow-elevated focus-within:ring-2 focus-within:ring-primary/30">
            Sfoglia file
            <input
              type="file"
              accept="application/pdf,.pdf"
              aria-label="Seleziona tabulato PDF"
              onChange={(e) => {
                handleFile(e.target.files?.[0] ?? null);
                e.currentTarget.value = "";
              }}
              disabled={busy || !selectedProfileId}
              className="hidden"
            />
          </label>
          <p className="mt-4 text-xs text-on-surface-variant">
            Formato PDF · dimensione massima 5&nbsp;MB
          </p>
        </div>

        {file && (
          <div className="flex items-center gap-3 rounded-xl border border-outline-variant/30 bg-surface-container-lowest px-4 py-3 shadow-card">
            <FileText
              className="h-5 w-5 shrink-0 text-primary"
              strokeWidth={1.5}
            />
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-semibold text-on-surface">
                {file.name}
              </p>
              <p className="text-xs text-on-surface-variant">
                {(file.size / 1024).toFixed(1)} KB
                {preview && ` · ${preview.sourceMonthLabel}`}
              </p>
            </div>
            {busy && (
              <span className="text-xs font-medium text-on-surface-variant">
                Elaborazione…
              </span>
            )}
          </div>
        )}
      </section>

      {/* Preview */}
      {preview && (
        <>
          <section className="space-y-3">
            <div className="rounded-xl border border-outline-variant/30 bg-surface-container-lowest p-4 shadow-card">
              <h2 className="font-display text-base font-semibold text-on-surface">
                Tabulato {preview.sourceMonthLabel}
              </h2>
              <p className="mt-1 text-sm text-on-surface-variant">
                Profilo {preview.profileName} · {preview.rows.length} dipendenti nel PDF ·{" "}
                <span className="font-semibold text-on-surface">
                  {matchedCount} associati
                </span>{" "}
                ·{" "}
                <span
                  className={
                    unmatchedCount > 0
                      ? "font-semibold text-rose-700"
                      : "text-on-surface-variant"
                  }
                >
                  {unmatchedCount} da associare
                </span>
              </p>
            </div>

            {preview.alreadyImported && (
              <InfoBanner kind="warning" title="File già importato">
                Questo tabulato è già stato importato il{" "}
                {new Date(
                  preview.alreadyImported.createdAt
                ).toLocaleString("it-IT")}
                .{" "}
                <Link
                  href={`/settings/payroll-import/history/${preview.alreadyImported.importId}`}
                  className="font-semibold underline hover:no-underline"
                >
                  Vedi import precedente
                </Link>
              </InfoBanner>
            )}

            {preview.orphans.length > 0 && (
              <InfoBanner kind="info" title="Dipendenti non presenti nel PDF">
                I saldi di{" "}
                <strong>
                  {preview.orphans
                    .map((o) => o.displayName)
                    .join(", ")}
                </strong>{" "}
                non verranno modificati.
              </InfoBanner>
            )}
          </section>

          <section className="overflow-hidden rounded-xl border border-outline-variant/30 bg-surface-container-lowest shadow-card">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-surface-container bg-surface-container-low/50">
                  <th className="px-4 py-3 text-xs font-semibold tracking-wider text-on-surface-variant">
                    Matr.
                  </th>
                  <th className="px-4 py-3 text-xs font-semibold tracking-wider text-on-surface-variant">
                    Dipendente PDF
                  </th>
                  <th className="px-4 py-3 text-xs font-semibold tracking-wider text-on-surface-variant">
                    Dipendente app
                  </th>
                  <th className="px-4 py-3 text-right text-xs font-semibold tracking-wider text-on-surface-variant">
                    Ferie (gg)
                  </th>
                  <th className="px-4 py-3 text-right text-xs font-semibold tracking-wider text-on-surface-variant">
                    ROL (h)
                  </th>
                  <th className="px-4 py-3 text-xs font-semibold tracking-wider text-on-surface-variant">
                    Note
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-surface-container-low">
                {preview.rows.map((r) => (
                  <tr
                    key={r.matricola}
                    className={
                      r.matched
                        ? "transition-colors hover:bg-surface-container-low/50"
                        : "bg-rose-50/60 transition-colors hover:bg-rose-50"
                    }
                  >
                    <td className="px-4 py-3 font-mono text-on-surface-variant">
                      {r.matricola}
                    </td>
                    <td className="px-4 py-3 font-semibold text-on-surface">
                      {r.cognomePdf} {r.nomePdf}
                    </td>
                    <td className="px-4 py-3">
                      {r.matched ? (
                        <span className="text-on-surface">
                          {r.employeeDisplayName}
                        </span>
                      ) : (
                        <select
                          aria-label={`Associa matricola ${r.matricola}`}
                          className="rounded-lg border border-outline-variant/40 bg-surface-container-lowest px-2 py-1.5 text-sm text-on-surface focus:border-primary focus:outline-none focus-visible:ring-2 focus-visible:ring-primary/30"
                          defaultValue=""
                          onChange={(e) =>
                            associate(r.matricola, e.target.value)
                          }
                          disabled={busy}
                        >
                          <option value="">— Associa a… —</option>
                          {available.map((a) => (
                            <option key={a.id} value={a.id}>
                              {a.displayName}
                            </option>
                          ))}
                        </select>
                      )}
                    </td>
                    <td className="px-4 py-3 text-right">
                      {r.matched ? <DiffCell pair={r.vacation} /> : "—"}
                    </td>
                    <td className="px-4 py-3 text-right">
                      {r.matched ? <DiffCell pair={r.rol} /> : "—"}
                    </td>
                    <td className="px-4 py-3 text-xs text-on-surface-variant">
                      {r.warnings.join("; ")}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </section>

          <div className="flex items-center justify-between gap-3">
            <p className="text-xs text-on-surface-variant">
              {unmatchedCount > 0
                ? `Associa le ${unmatchedCount} matricole mancanti per abilitare la conferma.`
                : "Tutte le matricole sono associate, pronto per la conferma."}
            </p>
            <button
              onClick={handleConfirm}
              disabled={!canConfirm}
              className="rounded-lg bg-primary px-5 py-2 text-sm font-semibold text-on-primary shadow-card transition-shadow hover:shadow-elevated disabled:cursor-not-allowed disabled:opacity-50"
            >
              Conferma import
            </button>
          </div>
        </>
      )}
    </div>
  );
}

function DiffCell({ pair }: { pair: DiffPair }) {
  const diff = pair.newRemaining - pair.currentRemaining;
  const color =
    Math.abs(diff) < 0.005
      ? "text-on-surface"
      : diff > 0
      ? "text-emerald-700"
      : "text-rose-700";
  return (
    <span className="font-mono">
      <span className="text-on-surface-variant">
        {pair.currentRemaining.toFixed(2)}
      </span>
      <span className="mx-1 text-on-surface-variant">→</span>
      <span className={`font-semibold ${color}`}>
        {pair.newRemaining.toFixed(2)}
      </span>
    </span>
  );
}
