"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { toast } from "sonner";
import { formatDate } from "@/lib/formatTime";
import { CalendarDays, Pencil, Trash2, UserPlus, Users, X } from "lucide-react";
import { useModalA11y } from "@/hooks/useModalA11y";
import { InfoBanner } from "@/components/InfoBanner";
import { PageTitle } from "@/components/PageTitle";
import { useConfirm } from "@/components/ConfirmProvider";

interface Employee {
  id: string;
  name: string;
  displayName: string | null;
  avatarUrl: string | null;
  aliases: string[];
  totalDays: number;
  lastSeen: string | null;
  terminationDate: string | null;
}

const actionClass = "inline-flex min-h-11 min-w-11 items-center justify-center gap-2 whitespace-nowrap rounded-sm px-2 text-sm font-medium text-on-surface-variant transition-colors hover:bg-surface-container-low hover:text-on-surface focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus active:bg-surface-container sm:px-3";
const inputClass = "mt-2 min-h-11 w-full rounded-sm border border-outline bg-surface-container-lowest px-3 text-base text-on-surface outline-2 outline-transparent outline-offset-[-3px] placeholder:text-on-surface-variant/70 hover:bg-surface-container-low focus-visible:outline-focus sm:text-sm";

function Avatar({ emp, size = "md" }: { emp: Employee; size?: "sm" | "md" }) {
  const name = emp.displayName || emp.name;
  const initials = name.split(" ").map((w) => w[0]).join("").toUpperCase().slice(0, 2);
  const dim = size === "sm" ? "h-8 w-8 text-xs" : "h-10 w-10 text-sm";

  if (emp.avatarUrl) {
    return (
      <Image
        src={emp.avatarUrl}
        alt=""
        width={size === "sm" ? 32 : 40}
        height={size === "sm" ? 32 : 40}
        className={`${dim} shrink-0 rounded-full object-cover ring-1 ring-outline-variant`}
      />
    );
  }
  return (
    <div
      aria-hidden="true"
      className={`${dim} flex shrink-0 items-center justify-center rounded-full bg-primary-fixed/40 font-semibold text-primary ring-1 ring-outline-variant`}
    >
      {initials}
    </div>
  );
}

export default function EmployeesPage() {
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [loading, setLoading] = useState(true);
  const [showTerminated, setShowTerminated] = useState(false);

  const [showModal, setShowModal] = useState(false);
  const [formName, setFormName] = useState("");
  const [formDisplayName, setFormDisplayName] = useState("");
  const [formHireDate, setFormHireDate] = useState("");
  const [formContractType, setFormContractType] = useState("FULL_TIME");
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const confirm = useConfirm();

  async function handleDelete(empId: string, empName: string) {
    const ok = await confirm({
      title: "Elimina dipendente",
      message: (
        <>
          Eliminare <strong>{empName}</strong>? Verranno cancellate tutte le
          timbrature, ferie, anomalie e dati associati. L&apos;operazione è
          irreversibile.
        </>
      ),
      confirmLabel: "Elimina definitivamente",
      danger: true,
    });
    if (!ok) return;
    try {
      const res = await fetch(`/api/employees/${empId}`, { method: "DELETE" });
      if (res.ok) {
        toast.success(`Dipendente eliminato`);
        load();
      } else {
        const data = await res.json().catch(() => ({}));
        toast.error(data.error ?? "Errore nell'eliminazione");
      }
    } catch {
      toast.error("Errore di rete");
    }
  }

  const load = useCallback(() => {
    setLoading(true);
    fetch("/api/employees")
      .then((r) => r.json())
      .then(setEmployees)
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const openModal = () => {
    setFormName("");
    setFormDisplayName("");
    setFormHireDate("");
    setFormContractType("FULL_TIME");
    setFormError(null);
    setShowModal(true);
  };

  const closeModal = useCallback(() => {
    if (submitting) return;
    setShowModal(false);
  }, [submitting]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    if (!formName.trim()) {
      setFormError("Il nome è obbligatorio");
      return;
    }
    setSubmitting(true);
    try {
      const res = await fetch("/api/employees", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: formName.trim(),
          displayName: formDisplayName.trim() || undefined,
          hireDate: formHireDate || undefined,
          contractType: formContractType,
        }),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        setFormError(err.error || `Errore ${res.status}`);
        return;
      }
      setShowModal(false);
      toast.success("Dipendente creato");
      load();
    } catch {
      setFormError("Errore di rete");
    } finally {
      setSubmitting(false);
    }
  };

  const visibleEmployees = showTerminated
    ? employees
    : employees.filter((e) => !e.terminationDate);

  return (
    <div className="space-y-6">
      <header className="flex flex-col gap-5 border-b border-outline-variant/60 pb-6 md:flex-row md:items-end md:justify-between">
        <div className="min-w-0">
          <PageTitle icon={Users}>Dipendenti</PageTitle>
          <p className="mt-2 text-base text-on-surface-variant">Elenco completo del personale.</p>
        </div>
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-end">
          <label className="flex min-h-11 cursor-pointer items-center gap-3 rounded-sm px-2 text-sm text-on-surface-variant hover:bg-surface-container-low focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-focus">
            <input
              type="checkbox"
              checked={showTerminated}
              onChange={(e) => setShowTerminated(e.target.checked)}
              className="h-4 w-4 rounded border-outline text-primary accent-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus"
            />
            Mostra cessati
          </label>
          <button
            type="button"
            onClick={openModal}
            className="inline-flex min-h-11 items-center justify-center gap-2 whitespace-nowrap rounded-sm bg-primary px-4 text-sm font-medium text-on-primary transition-colors hover:bg-primary-container focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus active:bg-primary-container"
          >
            <UserPlus className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" />
            Nuovo dipendente
          </button>
        </div>
      </header>

      {loading ? (
        <div className="flex min-h-64 items-center justify-center border-b border-outline-variant/60 text-on-surface-variant" role="status">
          Caricamento…
        </div>
      ) : visibleEmployees.length === 0 ? (
        <div className="flex flex-col items-center gap-4 border-b border-outline-variant/60 px-4 py-12 text-center">
          <Users className="h-6 w-6 text-on-surface-variant" strokeWidth={1.5} aria-hidden="true" />
          <p className="max-w-md text-base text-on-surface-variant">
            Nessun dipendente trovato. Crea il primo con &quot;Nuovo dipendente&quot; o importa un file WhatsApp.
          </p>
        </div>
      ) : (
        <div>
          <table className="w-full table-fixed text-left text-sm sm:table-auto">
            <caption className="sr-only">Registro del personale</caption>
            <thead>
              <tr className="border-b border-outline-variant/60">
                <th scope="col" className="px-2 py-3 text-xs font-medium text-on-surface-variant sm:px-4 sm:text-sm">Dipendente</th>
                <th scope="col" className="hidden px-4 py-3 text-sm font-medium text-on-surface-variant md:table-cell">Giorni registrati</th>
                <th scope="col" className="hidden px-4 py-3 text-sm font-medium text-on-surface-variant md:table-cell">Ultima presenza</th>
                <th scope="col" className="w-[140px] px-2 py-3 text-right text-xs font-medium text-on-surface-variant sm:w-[310px] sm:px-4 sm:text-sm">Azioni</th>
              </tr>
            </thead>
            <tbody>
              {visibleEmployees.map((emp) => (
                <tr key={emp.id} className="border-b border-surface-container transition-colors last:border-b-0 hover:bg-surface-container-low/60">
                  <td className="px-2 py-3 sm:px-4">
                    <div className="flex min-w-0 items-center gap-3">
                      <Avatar emp={emp} />
                      <div className="min-w-0">
                        <Link
                          href={`/employees/${emp.id}`}
                          className="block break-words rounded-sm font-semibold text-on-surface underline-offset-4 hover:text-primary hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus"
                        >
                          {emp.displayName || emp.name}
                        </Link>
                        {emp.displayName && (
                          <div className="mt-0.5 break-words text-xs text-on-surface-variant">{emp.name}</div>
                        )}
                        {emp.terminationDate && (
                          <div className="mt-1 text-xs font-medium text-error">Cessato il {formatDate(emp.terminationDate)}</div>
                        )}
                      </div>
                    </div>
                  </td>
                  <td className="hidden px-4 py-3 tabular-nums text-on-surface-variant md:table-cell">{emp.totalDays}</td>
                  <td className="hidden px-4 py-3 tabular-nums text-on-surface-variant md:table-cell">
                    {emp.lastSeen ? formatDate(emp.lastSeen) : "Nessuna presenza"}
                  </td>
                  <td className="px-1 py-2 sm:px-4">
                    <div className="flex items-center justify-end">
                      <Link href={`/employees/${emp.id}`} className={actionClass} aria-label={`Apri il calendario di ${emp.displayName ?? emp.name}`}>
                        <CalendarDays className="h-4 w-4 shrink-0" strokeWidth={1.5} aria-hidden="true" />
                        <span className="hidden sm:inline">Calendario</span>
                      </Link>
                      <Link href={`/employees/${emp.id}/edit`} className={actionClass} aria-label={`Modifica il profilo di ${emp.displayName ?? emp.name}`}>
                        <Pencil className="h-4 w-4 shrink-0" strokeWidth={1.5} aria-hidden="true" />
                        <span className="hidden sm:inline">Profilo</span>
                      </Link>
                      <button
                        type="button"
                        onClick={() => handleDelete(emp.id, emp.displayName ?? emp.name)}
                        className={`${actionClass} text-error hover:bg-error-container/40 hover:text-error`}
                        aria-label={`Elimina ${emp.displayName ?? emp.name}`}
                      >
                        <Trash2 className="h-4 w-4 shrink-0" strokeWidth={1.5} aria-hidden="true" />
                        <span className="hidden sm:inline">Elimina</span>
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {showModal && (
        <NewEmployeeModal
          closeModal={closeModal}
          handleSubmit={handleSubmit}
          formName={formName}
          setFormName={setFormName}
          formDisplayName={formDisplayName}
          setFormDisplayName={setFormDisplayName}
          formHireDate={formHireDate}
          setFormHireDate={setFormHireDate}
          formContractType={formContractType}
          setFormContractType={setFormContractType}
          formError={formError}
          submitting={submitting}
        />
      )}
    </div>
  );
}

function NewEmployeeModal({
  closeModal,
  handleSubmit,
  formName,
  setFormName,
  formDisplayName,
  setFormDisplayName,
  formHireDate,
  setFormHireDate,
  formContractType,
  setFormContractType,
  formError,
  submitting,
}: {
  closeModal: () => void;
  handleSubmit: (e: React.FormEvent) => void;
  formName: string;
  setFormName: (v: string) => void;
  formDisplayName: string;
  setFormDisplayName: (v: string) => void;
  formHireDate: string;
  setFormHireDate: (v: string) => void;
  formContractType: string;
  setFormContractType: (v: string) => void;
  formError: string | null;
  submitting: boolean;
}) {
  const modalContentRef = useRef<HTMLDivElement>(null);
  useModalA11y(modalContentRef, closeModal);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto overscroll-contain bg-black/30 p-4"
      onClick={closeModal}
    >
      <div
        ref={modalContentRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="new-employee-title"
        className="my-auto w-full max-w-lg rounded-lg bg-surface-container-lowest p-5 shadow-elevated sm:p-6"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-6 flex items-center justify-between gap-4 border-b border-surface-container pb-4">
          <h2 id="new-employee-title" className="flex items-center gap-2 font-display text-lg font-semibold text-on-surface">
            <UserPlus className="h-5 w-5 text-primary" strokeWidth={1.5} aria-hidden="true" />
            Nuovo dipendente
          </h2>
          <button
            type="button"
            onClick={closeModal}
            aria-label="Chiudi"
            className="flex min-h-11 min-w-11 shrink-0 items-center justify-center rounded-sm text-on-surface-variant transition-colors hover:bg-surface-container-low hover:text-on-surface focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus active:bg-surface-container"
          >
            <X className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-5">
          <div>
            <label htmlFor="emp-name" className="block text-sm font-medium text-on-surface-variant">
              Nome <span className="text-error">obbligatorio</span>
            </label>
            <input
              id="emp-name"
              name="name"
              type="text"
              autoComplete="off"
              value={formName}
              onChange={(e) => setFormName(e.target.value)}
              required
              autoFocus
              placeholder="es. Mario Rossi"
              aria-invalid={Boolean(formError)}
              aria-describedby="emp-name-help"
              className={inputClass}
            />
            <p id="emp-name-help" className="mt-2 text-sm text-on-surface-variant">
              Nome &quot;tecnico&quot;, deve corrispondere al nome usato nei messaggi WhatsApp per il match automatico.
            </p>
          </div>

          <div>
            <label htmlFor="emp-display-name" className="block text-sm font-medium text-on-surface-variant">Nome visualizzato</label>
            <input
              id="emp-display-name"
              name="displayName"
              type="text"
              autoComplete="off"
              value={formDisplayName}
              onChange={(e) => setFormDisplayName(e.target.value)}
              placeholder="(opzionale)"
              className={inputClass}
            />
          </div>

          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
            <div>
              <label htmlFor="emp-hire-date" className="block text-sm font-medium text-on-surface-variant">Data assunzione</label>
              <input
                id="emp-hire-date"
                name="hireDate"
                type="date"
                autoComplete="off"
                value={formHireDate}
                onChange={(e) => setFormHireDate(e.target.value)}
                className={inputClass}
              />
            </div>
            <div>
              <label htmlFor="emp-contract-type" className="block text-sm font-medium text-on-surface-variant">Tipo contratto</label>
              <select
                id="emp-contract-type"
                name="contractType"
                value={formContractType}
                onChange={(e) => setFormContractType(e.target.value)}
                className={inputClass}
              >
                <option value="FULL_TIME">Full-time</option>
                <option value="PART_TIME">Part-time</option>
              </select>
            </div>
          </div>

          {formError && <InfoBanner kind="error">{formError}</InfoBanner>}

          <div className="flex flex-col-reverse gap-2 border-t border-surface-container pt-4 sm:flex-row sm:justify-end">
            <button
              type="button"
              onClick={closeModal}
              disabled={submitting}
              className="min-h-11 rounded-sm border border-outline-variant px-4 text-sm font-medium text-on-surface transition-colors hover:bg-surface-container-low focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus active:bg-surface-container disabled:cursor-not-allowed disabled:opacity-50"
            >
              Annulla
            </button>
            <button
              type="submit"
              disabled={submitting}
              aria-busy={submitting}
              className="min-h-11 rounded-sm bg-primary px-4 text-sm font-medium text-on-primary transition-colors hover:bg-primary-container focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus active:bg-primary-container disabled:cursor-not-allowed disabled:opacity-50"
            >
              {submitting ? "Creazione…" : "Crea"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
