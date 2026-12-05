"use client";

import { useEffect, useState, useRef, useCallback } from "react";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import Image from "next/image";
import { toast } from "sonner";
import { useConfirm } from "@/components/ConfirmProvider";
import { KeyRound, Copy, Check, Camera } from "lucide-react";
import { Breadcrumb } from "@/components/Breadcrumb";
import { PageTitle } from "@/components/PageTitle";
import { Users } from "lucide-react";
import { StatusBadge } from "@/components/StatusBadge";
import { InfoBanner } from "@/components/InfoBanner";
import { formatDateIsoIt } from "@/lib/date-utils";
import { WorkTimeAdjustments } from "@/components/WorkTimeAdjustments";
import type { ReactNode } from "react";

interface EmployeeProfile {
  id: string;
  name: string;
  displayName: string | null;
  avatarUrl: string | null;
  aliases: string[];
  hireDate: string | null;
  contractType: string;
  email: string | null;
  nfcUid: string | null;
  payrollId: string | null;
  leavePredictorEnabled?: boolean;
  telegramChatId: string | null;
  telegramUsername: string | null;
  vacationCarryOver: number;
  rolCarryOver: number;
  vacationAccrualAdjust: number;
  rolAccrualAdjust: number;
  terminationDate: string | null;
  terminationReason: string | null;
}

const inputClass = "mt-2 min-h-11 w-full rounded-sm border border-outline bg-surface-container-lowest px-3 text-base text-on-surface outline-2 outline-transparent outline-offset-[-3px] placeholder:text-on-surface-variant/70 hover:bg-surface-container-low focus-visible:outline-focus disabled:cursor-not-allowed disabled:bg-surface-container-low disabled:opacity-55 sm:text-sm";
const labelClass = "block text-sm font-medium text-on-surface-variant";
const helperClass = "mt-2 text-sm text-on-surface-variant";
const secondaryButtonClass = "inline-flex min-h-11 items-center justify-center gap-2 whitespace-nowrap rounded-sm border border-outline-variant bg-surface-container-lowest px-4 text-sm font-medium text-on-surface transition-colors hover:bg-surface-container-low focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus active:bg-surface-container disabled:cursor-not-allowed disabled:opacity-50";
const primaryButtonClass = "inline-flex min-h-11 items-center justify-center gap-2 whitespace-nowrap rounded-sm bg-primary px-4 text-sm font-medium text-on-primary transition-colors hover:bg-primary-container focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus active:bg-primary-container disabled:cursor-not-allowed disabled:opacity-50";
const dangerButtonClass = "inline-flex min-h-11 items-center justify-center gap-2 whitespace-nowrap rounded-sm border border-error/40 bg-surface-container-lowest px-4 text-sm font-medium text-error transition-colors hover:bg-error-container/40 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus active:bg-error-container/60 disabled:cursor-not-allowed disabled:opacity-50";

export default function EmployeeEditPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [profile, setProfile] = useState<EmployeeProfile | null>(null);
  const [displayName, setDisplayName] = useState("");
  const [hireDate, setHireDate] = useState("");
  const [contractType, setContractType] = useState("FULL_TIME");
  const [leavePredictorEnabled, setLeavePredictorEnabled] = useState(false);
  const [email, setEmail] = useState("");
  const [nfcUid, setNfcUid] = useState("");
  const [payrollId, setPayrollId] = useState("");
  const [telegramChatId, setTelegramChatId] = useState("");
  const [telegramUsername, setTelegramUsername] = useState("");
  const [vacationCarryOver, setVacationCarryOver] = useState("0");
  const [rolCarryOver, setRolCarryOver] = useState("0");
  const [vacationAccrualAdjust, setVacationAccrualAdjust] = useState("0");
  const [rolAccrualAdjust, setRolAccrualAdjust] = useState("0");
  const [terminationDate, setTerminationDate] = useState("");
  const [terminationReason, setTerminationReason] = useState<"RESIGNATION" | "DISMISSAL" | "OTHER">("RESIGNATION");
  const [terminationNote, setTerminationNote] = useState("");
  const [terminating, setTerminating] = useState(false);
  const [preview, setPreview] = useState<string | null>(null);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<{ type: "ok" | "err"; text: string } | null>(null);

  const confirm = useConfirm();
  const [apiKeyState, setApiKeyState] = useState<{
    exists: boolean;
    active?: boolean;
    createdAt?: string;
  } | null>(null);
  const [newKeyPlaintext, setNewKeyPlaintext] = useState<string | null>(null);
  const [keyCopied, setKeyCopied] = useState(false);
  const [keyBusy, setKeyBusy] = useState(false);

  const loadApiKeyState = useCallback(async () => {
    try {
      const res = await fetch(`/api/employees/${id}/api-key`);
      if (res.ok) setApiKeyState(await res.json());
    } catch {
      console.error("Impossibile caricare stato chiave API");
    }
  }, [id]);

  const handleGenerateKey = async () => {
    if (apiKeyState?.exists) {
      const ok = await confirm({
        title: "Rigenera API Key",
        message: "La chiave attuale verrà invalidata. Le applicazioni che la usano smetteranno di funzionare. Continuare?",
        confirmLabel: "Rigenera",
        danger: true,
      });
      if (!ok) return;
    }
    setKeyBusy(true);
    try {
      const res = await fetch(`/api/employees/${id}/api-key`, { method: "POST" });
      if (res.ok) {
        const data = await res.json();
        setNewKeyPlaintext(data.key);
        setKeyCopied(false);
        toast.success("API Key generata");
        loadApiKeyState();
      } else {
        const err = await res.json().catch(() => ({}));
        toast.error(err.error || "Errore nella generazione");
      }
    } finally {
      setKeyBusy(false);
    }
  };

  const handleToggleActive = async () => {
    setKeyBusy(true);
    try {
      const res = await fetch(`/api/employees/${id}/api-key`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ active: !apiKeyState?.active }),
      });
      if (res.ok) {
        toast.success(apiKeyState?.active ? "API Key disattivata" : "API Key riattivata");
        loadApiKeyState();
      }
    } finally {
      setKeyBusy(false);
    }
  };

  const handleDeleteKey = async () => {
    const ok = await confirm({
      title: "Elimina API Key",
      message: "La chiave verrà eliminata definitivamente. Per usare il portale dipendente dovrà essere rigenerata.",
      confirmLabel: "Elimina",
      danger: true,
    });
    if (!ok) return;
    setKeyBusy(true);
    try {
      await fetch(`/api/employees/${id}/api-key`, { method: "DELETE" });
      toast.success("API Key eliminata");
      setNewKeyPlaintext(null);
      loadApiKeyState();
    } finally {
      setKeyBusy(false);
    }
  };

  const copyKey = () => {
    if (!newKeyPlaintext) return;
    navigator.clipboard.writeText(newKeyPlaintext);
    setKeyCopied(true);
    toast.success("Chiave copiata negli appunti");
    setTimeout(() => setKeyCopied(false), 3000);
  };

  useEffect(() => {
    fetch(`/api/employees/${id}`)
      .then((r) => r.json())
      .then((data: EmployeeProfile) => {
        setProfile(data);
        setDisplayName(data.displayName ?? "");
        setHireDate(data.hireDate ?? "");
        setContractType(data.contractType ?? "FULL_TIME");
        setLeavePredictorEnabled(data.leavePredictorEnabled ?? false);
        setEmail(data.email ?? "");
        setNfcUid(data.nfcUid ?? "");
        setPayrollId(data.payrollId ?? "");
        setTelegramChatId(data.telegramChatId ?? "");
        setTelegramUsername(data.telegramUsername ?? "");
        setVacationCarryOver(String(data.vacationCarryOver ?? 0));
        setRolCarryOver(String(data.rolCarryOver ?? 0));
        setVacationAccrualAdjust(String(data.vacationAccrualAdjust ?? 0));
        setRolAccrualAdjust(String(data.rolAccrualAdjust ?? 0));
        if (data.avatarUrl) setPreview(data.avatarUrl);
        setTerminationDate(data.terminationDate ?? new Date().toISOString().slice(0, 10));
      })
      .finally(() => setLoading(false));
    loadApiKeyState();
  }, [id, loadApiKeyState]);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setSelectedFile(file);
    const reader = new FileReader();
    reader.onload = () => setPreview(reader.result as string);
    reader.readAsDataURL(file);
  };

  const handleSave = async () => {
    setSaving(true);
    setMessage(null);
    const form = new FormData();
    form.append("displayName", displayName);
    if (hireDate) form.append("hireDate", hireDate);
    form.append("contractType", contractType);
    form.append("leavePredictorEnabled", String(leavePredictorEnabled));
    form.append("email", email);
    form.append("nfcUid", nfcUid);
    form.append("payrollId", payrollId);
    form.append("telegramChatId", telegramChatId);
    form.append("telegramUsername", telegramUsername);
    form.append("vacationCarryOver", vacationCarryOver);
    form.append("rolCarryOver", rolCarryOver);
    form.append("vacationAccrualAdjust", vacationAccrualAdjust);
    form.append("rolAccrualAdjust", rolAccrualAdjust);
    if (selectedFile) form.append("avatar", selectedFile);

    try {
      const res = await fetch(`/api/employees/${id}`, { method: "PUT", body: form });
      if (res.ok) {
        const updated: EmployeeProfile = await res.json();
        setProfile(updated);
        setSelectedFile(null);
        if (updated.avatarUrl) setPreview(updated.avatarUrl);
        setMessage({ type: "ok", text: "Profilo aggiornato!" });
      } else {
        const err = await res.json().catch(() => ({}));
        setMessage({ type: "err", text: err.error || "Errore nel salvataggio" });
      }
    } catch {
      setMessage({ type: "err", text: "Errore di rete" });
    } finally {
      setSaving(false);
    }
  };

  const handleTerminate = async () => {
    const ok = await confirm({
      title: "Termina rapporto",
      message:
        "Il dipendente verra' marcato come cessato a partire dalla data scelta (ultimo giorno lavorativo incluso). " +
        "La tessera NFC e la chat Telegram verranno liberate per riuso. Lo storico resta intatto. Continuare?",
      confirmLabel: "Termina rapporto",
      danger: true,
    });
    if (!ok) return;
    setTerminating(true);
    try {
      const res = await fetch(`/api/employees/${id}/termination`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          terminationDate,
          reason: terminationReason,
          note: terminationNote.trim() || undefined,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok) {
        toast.success("Rapporto cessato");
        if (Array.isArray(data.warnings) && data.warnings.length > 0) {
          for (const w of data.warnings) toast.warning(w);
        }
        router.push("/employees");
      } else {
        toast.error(data.error || "Errore nella cessazione");
      }
    } finally {
      setTerminating(false);
    }
  };

  const handleReactivate = async () => {
    const ok = await confirm({
      title: "Riattiva dipendente",
      message:
        "Il rapporto verra' riattivato. Tessera NFC e chat Telegram, liberate alla cessazione, vanno riassegnate manualmente. Continuare?",
      confirmLabel: "Riattiva",
    });
    if (!ok) return;
    setTerminating(true);
    try {
      const res = await fetch(`/api/employees/${id}/termination`, { method: "DELETE" });
      if (res.ok) {
        toast.success("Dipendente riattivato");
        router.refresh();
        window.location.reload();
      } else {
        const data = await res.json().catch(() => ({}));
        toast.error(data.error || "Errore nella riattivazione");
      }
    } finally {
      setTerminating(false);
    }
  };

  if (loading) {
    return <div className="flex min-h-64 items-center justify-center text-on-surface-variant" role="status">Caricamento…</div>;
  }

  if (!profile) {
    return (
      <div className="mx-auto max-w-[960px] border-y border-outline-variant/60 px-4 py-12 text-center text-on-surface-variant">
        Dipendente non trovato
      </div>
    );
  }

  const initials = (profile.displayName || profile.name)
    .split(" ")
    .map((w) => w[0])
    .join("")
    .toUpperCase()
    .slice(0, 2);

  return (
    <div className="mx-auto w-full max-w-[960px]">
      <header className="mb-8 space-y-4 border-b border-outline-variant/60 pb-6">
        <Breadcrumb items={[
          { label: "Dipendenti", href: "/employees" },
          { label: profile.displayName || profile.name },
          { label: "Modifica profilo" },
        ]} />
        <div>
          <PageTitle icon={Users}>Modifica profilo</PageTitle>
          <p className="mt-2 break-words text-base text-on-surface-variant">{profile.displayName || profile.name}</p>
        </div>
      </header>

      <div className="space-y-8">
        <FormSection id="identity-section" title="Identità e avatar">
          <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-center">
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              aria-label="Carica un nuovo avatar"
              className="group relative h-24 w-24 shrink-0 overflow-hidden rounded-full border border-outline-variant transition-colors hover:border-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus active:border-primary"
            >
              {preview ? (
                <Image src={preview} alt="" fill unoptimized className="h-full w-full object-cover" />
              ) : (
                <div aria-hidden="true" className="flex h-full w-full items-center justify-center bg-primary-fixed/40 text-2xl font-semibold text-primary">
                  {initials}
                </div>
              )}
              <div className="absolute inset-0 flex items-center justify-center bg-black/40 opacity-0 transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100">
                <Camera className="h-6 w-6 text-on-primary" strokeWidth={1.5} aria-hidden="true" />
              </div>
            </button>
            <div>
              <p className="text-sm font-medium text-on-surface">Foto del dipendente</p>
              <p className="mt-1 text-sm text-on-surface-variant">Clicca per caricare un avatar (max 2MB)</p>
            </div>
            <input
              ref={fileInputRef}
              type="file"
              aria-label="File avatar"
              accept="image/jpeg,image/png,image/webp,image/gif"
              onChange={handleFileChange}
              className="hidden"
            />
          </div>
          <div className="grid grid-cols-1 gap-x-6 gap-y-5 md:grid-cols-2">
            <div>
              <label htmlFor="employee-name" className={labelClass}>Nome originale (WhatsApp)</label>
              <input id="employee-name" name="name" type="text" autoComplete="off" value={profile.name} disabled className={`${inputClass} disabled:cursor-not-allowed disabled:opacity-55`} />
            </div>
            <div>
              <label htmlFor="employee-display-name" className={labelClass}>Nome visualizzato</label>
              <input
                id="employee-display-name"
                name="displayName"
                type="text"
                autoComplete="name"
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                placeholder={profile.name}
                className={inputClass}
              />
              <p className={helperClass}>Lascia vuoto per usare il nome originale</p>
            </div>
          </div>
        </FormSection>

        <FormSection id="contract-section" title="Contratto e maturazione">
          <div className="grid grid-cols-1 gap-x-6 gap-y-5 md:grid-cols-2">
            <div>
              <label htmlFor="employee-hire-date" className={labelClass}>Data assunzione</label>
              <input id="employee-hire-date" name="hireDate" type="date" autoComplete="off" value={hireDate} onChange={(e) => setHireDate(e.target.value)} className={inputClass} />
              <p className={helperClass}>Per il calcolo della maturazione ferie/ROL</p>
            </div>
            <div>
              <label htmlFor="employee-contract-type" className={labelClass}>Tipo contratto</label>
              <select id="employee-contract-type" name="contractType" value={contractType} onChange={(e) => setContractType(e.target.value)} className={inputClass}>
                <option value="FULL_TIME">Full-time (40h)</option>
                <option value="PART_TIME">Part-time</option>
              </select>
            </div>
            <label className="flex min-h-11 cursor-pointer items-start gap-3 rounded-sm bg-surface-container-low px-4 py-4 focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-focus md:col-span-2">
              <input
                name="leavePredictorEnabled"
                type="checkbox"
                checked={leavePredictorEnabled}
                onChange={(e) => setLeavePredictorEnabled(e.target.checked)}
                className="mt-1 h-4 w-4 shrink-0 rounded border-outline text-primary accent-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus"
              />
              <span>
                <span className="block text-sm font-medium text-on-surface">Predittore ammortamento ferie</span>
                <span className="mt-1 block text-sm text-on-surface-variant">
                  Distribuisce automaticamente il residuo ferie/permessi sui giorni lavorativi futuri,
                  ricalcolato a ogni upload del monte. I giorni proposti vanno confermati dall&apos;HR.
                </span>
              </span>
            </label>
          </div>
        </FormSection>

        <FormSection id="contact-section" title="Canali di contatto e identificativi">
          <div className="grid grid-cols-1 gap-x-6 gap-y-5 md:grid-cols-2">
            <div>
              <label htmlFor="employee-email" className={labelClass}>Email</label>
              <input id="employee-email" name="email" type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="mario.rossi@example.com" className={inputClass} />
              <p className={helperClass}>Usata per ricevere richieste ferie via email e per le notifiche di approvazione/rifiuto</p>
            </div>
            <div>
              <label htmlFor="employee-nfc-uid" className={labelClass}>UID tessera NFC</label>
              <input id="employee-nfc-uid" name="nfcUid" type="text" autoComplete="off" value={nfcUid} onChange={(e) => setNfcUid(e.target.value)} placeholder="es. 04A1B2C3" className={inputClass} />
              <p className={helperClass}>
                Usa caratteri esadecimali. Puoi anche associare un UID dal pannello{" "}
                <Link href="/settings/nfc" className="rounded-sm text-primary underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus">Postazione NFC</Link>.
              </p>
            </div>
            <div>
              <label htmlFor="payrollId" className={labelClass}>Matricola paghe</label>
              <input id="payrollId" name="payrollId" type="text" autoComplete="off" value={payrollId} onChange={(e) => setPayrollId(e.target.value)} placeholder="es. 5" className={inputClass} />
              <p className={helperClass}>Numero matricola del consulente paghe, usato per l&apos;import del tabulato.</p>
            </div>
            <div>
              <label htmlFor="employee-telegram-chat-id" className={labelClass}>Telegram chat ID</label>
              <input id="employee-telegram-chat-id" name="telegramChatId" type="text" autoComplete="off" value={telegramChatId} onChange={(e) => setTelegramChatId(e.target.value)} placeholder="es. 123456789" className={inputClass} />
            </div>
            <div>
              <label htmlFor="employee-telegram-username" className={labelClass}>Username Telegram</label>
              <input id="employee-telegram-username" name="telegramUsername" type="text" autoComplete="off" value={telegramUsername} onChange={(e) => setTelegramUsername(e.target.value)} placeholder="@username" className={inputClass} />
            </div>
            <p className={`${helperClass} mt-0 md:col-span-2`}>
              Il dipendente ottiene il chat ID scrivendo <code className="font-mono">/start</code> al bot. Puoi anche collegarlo dal pannello{" "}
              <Link href="/settings/telegram" className="rounded-sm text-primary underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus">Bot Telegram</Link>.
            </p>
          </div>
        </FormSection>

        <FormSection
          id="balances-section"
          title="Saldi ferie e permessi (anno corrente)"
          description="I valori di maturazione automatici (in base ad anzianità e contratto) e l'utilizzato calcolato dalle richieste approvate restano gestiti dal sistema. Qui imposti i due riporti dall'anno scorso e gli aggiustamenti manuali per allineare i totali alla busta paga."
        >
          <div className="grid grid-cols-1 gap-x-6 gap-y-5 md:grid-cols-2">
            <div>
              <label htmlFor="vacation-carry-over" className={labelClass}>Riporto ferie da anno precedente (giorni)</label>
              <input id="vacation-carry-over" name="vacationCarryOver" type="number" inputMode="decimal" autoComplete="off" step="0.5" value={vacationCarryOver} onChange={(e) => setVacationCarryOver(e.target.value)} className={`${inputClass} tabular-nums`} />
            </div>
            <div>
              <label htmlFor="rol-carry-over" className={labelClass}>Riporto ROL da anno precedente (ore)</label>
              <input id="rol-carry-over" name="rolCarryOver" type="number" inputMode="decimal" autoComplete="off" step="0.5" value={rolCarryOver} onChange={(e) => setRolCarryOver(e.target.value)} className={`${inputClass} tabular-nums`} />
            </div>
            <div>
              <label htmlFor="vacation-accrual-adjust" className={labelClass}>Rettifica ferie maturate (giorni)</label>
              <input id="vacation-accrual-adjust" name="vacationAccrualAdjust" type="number" inputMode="decimal" autoComplete="off" step="0.5" value={vacationAccrualAdjust} onChange={(e) => setVacationAccrualAdjust(e.target.value)} className={`${inputClass} tabular-nums`} />
              <p className={helperClass}>Positivo se la busta paga ne mostra di più del sistema, negativo se di meno</p>
            </div>
            <div>
              <label htmlFor="rol-accrual-adjust" className={labelClass}>Rettifica ROL maturati (ore)</label>
              <input id="rol-accrual-adjust" name="rolAccrualAdjust" type="number" inputMode="decimal" autoComplete="off" step="0.5" value={rolAccrualAdjust} onChange={(e) => setRolAccrualAdjust(e.target.value)} className={`${inputClass} tabular-nums`} />
            </div>
          </div>
        </FormSection>

        <WorkTimeAdjustments employeeId={id} />

        <FormSection
          id="api-key-section"
          title="API Key personale"
          titleIcon={<KeyRound className="h-5 w-5 text-on-surface-variant" strokeWidth={1.5} aria-hidden="true" />}
          description="Consente al dipendente (o a un'applicazione esterna) di leggere le proprie timbrature via API."
        >
          <p className="mb-5 break-words text-sm text-on-surface-variant">Endpoint: <code className="font-mono text-sm">GET /api/employee-portal/records?from=...&amp;to=...</code></p>
          {apiKeyState === null ? (
            <div className="text-sm text-on-surface-variant" role="status">Caricamento…</div>
          ) : !apiKeyState.exists ? (
            <button type="button" onClick={handleGenerateKey} disabled={keyBusy} aria-busy={keyBusy} className={primaryButtonClass}>
              {keyBusy ? "Generazione…" : "Genera API Key"}
            </button>
          ) : (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center gap-3 text-sm">
                <StatusBadge kind={apiKeyState.active ? "success" : "error"}>{apiKeyState.active ? "Attiva" : "Disattivata"}</StatusBadge>
                <span className="text-on-surface-variant">Creata il {apiKeyState.createdAt ? formatDateIsoIt(apiKeyState.createdAt) : "non disponibile"}</span>
              </div>

              {newKeyPlaintext && (
                <InfoBanner kind="warning" title="Nuova chiave generata">
                  <p className="mb-3 text-sm">Copia questa chiave, non verrà più mostrata.</p>
                  <div className="flex flex-col gap-2 sm:flex-row sm:items-start">
                    <code className="min-w-0 flex-1 break-all rounded-sm bg-surface-container-lowest px-3 py-2 font-mono text-xs text-on-surface">{newKeyPlaintext}</code>
                    <button type="button" onClick={copyKey} className={secondaryButtonClass}>
                      {keyCopied ? <Check className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" /> : <Copy className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" />}
                      {keyCopied ? "Copiata" : "Copia"}
                    </button>
                  </div>
                </InfoBanner>
              )}

              <div className="flex flex-wrap gap-2">
                <button type="button" onClick={handleGenerateKey} disabled={keyBusy} className={secondaryButtonClass}>Rigenera</button>
                <button type="button" onClick={handleToggleActive} disabled={keyBusy} className={secondaryButtonClass}>{apiKeyState.active ? "Disattiva" : "Riattiva"}</button>
                <button type="button" onClick={handleDeleteKey} disabled={keyBusy} className={dangerButtonClass}>Elimina</button>
              </div>
            </div>
          )}
        </FormSection>

        <FormSection id="termination-section" title="Fine rapporto" danger>
          {profile.terminationDate ? (
            <div className="space-y-4">
              <p className="text-base text-on-surface-variant">
                Cessato il <strong className="font-semibold text-on-surface">{formatDateIsoIt(profile.terminationDate)}</strong>
                {profile.terminationReason ? `, ${profile.terminationReason}` : ""}.
              </p>
              <button type="button" onClick={handleReactivate} disabled={terminating} aria-busy={terminating} className={primaryButtonClass}>Riattiva</button>
            </div>
          ) : (
            <div>
              <p className="mb-5 text-sm text-on-surface-variant">Marca il dipendente come cessato dalla data scelta. Lo storico resta intatto; tessera NFC e chat Telegram vengono liberate.</p>
              <div className="grid grid-cols-1 gap-x-6 gap-y-5 md:grid-cols-2">
                <div>
                  <label htmlFor="termination-date" className={labelClass}>Data cessazione</label>
                  <input id="termination-date" name="terminationDate" type="date" autoComplete="off" value={terminationDate} onChange={(e) => setTerminationDate(e.target.value)} className={inputClass} />
                </div>
                <div>
                  <label htmlFor="termination-reason" className={labelClass}>Motivo</label>
                  <select id="termination-reason" name="terminationReason" value={terminationReason} onChange={(e) => setTerminationReason(e.target.value as "RESIGNATION" | "DISMISSAL" | "OTHER")} className={inputClass}>
                    <option value="RESIGNATION">Dimissioni</option>
                    <option value="DISMISSAL">Licenziamento</option>
                    <option value="OTHER">Altro</option>
                  </select>
                </div>
                <div className="md:col-span-2">
                  <label htmlFor="termination-note" className={labelClass}>Nota (opzionale)</label>
                  <input id="termination-note" name="terminationNote" type="text" autoComplete="off" value={terminationNote} onChange={(e) => setTerminationNote(e.target.value)} placeholder="es. trasferimento sede" className={inputClass} />
                </div>
              </div>
              <button type="button" onClick={handleTerminate} disabled={terminating} aria-busy={terminating} className={`${dangerButtonClass} mt-5`}>
                {terminating ? "Elaborazione…" : "Termina rapporto"}
              </button>
            </div>
          )}
        </FormSection>

        <div className="flex flex-col gap-4 border-t border-outline-variant/60 pt-5 sm:flex-row sm:items-center sm:justify-between">
          <div aria-live="polite">
            {message && <p role="status" className={`text-sm font-medium ${message.type === "ok" ? "text-success" : "text-error"}`}>{message.text}</p>}
          </div>
          <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <button type="button" onClick={() => router.push(`/employees/${id}`)} className={secondaryButtonClass}>Calendario</button>
            <button type="button" onClick={handleSave} disabled={saving} aria-busy={saving} className={primaryButtonClass}>
              {saving ? "Salvataggio…" : "Salva"}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

function FormSection({ id, title, description, titleIcon, danger = false, children }: { id: string; title: string; description?: string; titleIcon?: ReactNode; danger?: boolean; children: ReactNode }) {
  return (
    <section className="border-t border-outline-variant/60 pt-6" aria-labelledby={`${id}-title`}>
      <div className="mb-5">
        <h2 id={`${id}-title`} className={`flex items-center gap-2 font-display text-lg font-semibold ${danger ? "text-error" : "text-on-surface"}`}>
          {titleIcon}{title}
        </h2>
        {description && <p className="mt-2 max-w-3xl text-sm text-on-surface-variant">{description}</p>}
      </div>
      {children}
    </section>
  );
}
