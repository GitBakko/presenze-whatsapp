"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { toast } from "sonner";
import { Settings2 } from "lucide-react";
import { PageTitle } from "@/components/PageTitle";
import {
  createDefaultPayrollProfileConfig,
  type PayrollProfile,
  type PayrollProfileConfig,
} from "@/lib/payroll-profile";

const inputClass = "mt-1 min-h-11 w-full rounded-lg border border-outline-variant/40 bg-surface-container-lowest px-3 text-sm text-on-surface focus-visible:ring-2 focus-visible:ring-primary/40";

const categoryLabels = { vacation: "Ferie", holiday: "Festività soppresse", permission: "Permessi", balance: "B.O" };
const valueLabels = { resAP: "Residuo anno precedente", maturato: "Maturato", goduto: "Goduto", residuo: "Residuo" };

function TextField({ label, name, value, onChange, mono = false, type = "text" }: {
  label: string;
  name: string;
  value: string | number;
  onChange: (value: string) => void;
  mono?: boolean;
  type?: "text" | "number";
}) {
  return (
    <label className="block min-w-0 text-sm font-medium text-on-surface">
      {label}
      <input
        name={name}
        type={type}
        min={type === "number" ? 0 : undefined}
        max={type === "number" ? 50 : undefined}
        inputMode={type === "number" ? "numeric" : undefined}
        autoComplete="off"
        spellCheck={mono ? false : undefined}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        className={`${inputClass} ${mono ? "font-mono text-xs" : ""}`}
      />
    </label>
  );
}

function Section({ title, description, children }: { title: string; description: string; children: React.ReactNode }) {
  return (
    <section className="rounded-xl border border-outline-variant/30 bg-surface-container-lowest p-4 shadow-card sm:p-5">
      <h2 className="text-base font-semibold text-on-surface">{title}</h2>
      <p className="mt-1 text-xs text-on-surface-variant">{description}</p>
      <div className="mt-4 grid gap-4 sm:grid-cols-2">{children}</div>
    </section>
  );
}

function cloneProfile(profile: PayrollProfile): PayrollProfile {
  return structuredClone(profile);
}

export default function PayrollProfilesPage() {
  const [profiles, setProfiles] = useState<PayrollProfile[]>([]);
  const [form, setForm] = useState<PayrollProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetch("/api/settings/payroll-import/profiles")
      .then((res) => res.ok ? res.json() : Promise.reject(new Error("profiles")))
      .then((items: PayrollProfile[]) => {
        setProfiles(items);
        const selected = items.find((item) => item.isDefault) ?? items[0];
        if (selected) setForm(cloneProfile(selected));
      })
      .catch(() => toast.error("Errore caricamento profili"))
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    if (!dirty) return;
    const warn = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);

  function selectProfile(profile: PayrollProfile) {
    if (dirty && !window.confirm("Scartare le modifiche non salvate?")) return;
    setForm(cloneProfile(profile));
    setDirty(false);
    setError(null);
  }

  function newProfile() {
    if (dirty && !window.confirm("Scartare le modifiche non salvate?")) return;
    setForm({
      id: "",
      name: "",
      config: createDefaultPayrollProfileConfig(),
      isDefault: false,
      builtIn: false,
    });
    setDirty(false);
    setError(null);
  }

  function updateConfig(patch: Partial<PayrollProfileConfig>) {
    setForm((current) => current ? { ...current, config: { ...current.config, ...patch } } : current);
    setDirty(true);
  }

  function updateCategory(key: keyof PayrollProfileConfig["categories"], value: string) {
    if (!form) return;
    updateConfig({ categories: { ...form.config.categories, [key]: value } });
  }

  function updateValueIndex(key: keyof PayrollProfileConfig["valueIndexes"], value: number) {
    if (!form) return;
    updateConfig({ valueIndexes: { ...form.config.valueIndexes, [key]: value } });
  }

  function updateEmployeeField(field: keyof PayrollProfileConfig["employeeFields"], key: "category" | "column", value: string | number) {
    if (!form) return;
    updateConfig({
      employeeFields: {
        ...form.config.employeeFields,
        [field]: { ...form.config.employeeFields[field], [key]: value },
      },
    });
  }

  async function handleSave(event: React.FormEvent) {
    event.preventDefault();
    if (!form) return;
    setSaving(true);
    setError(null);
    try {
      const editing = Boolean(form.id && !form.builtIn);
      const res = await fetch("/api/settings/payroll-import/profiles", {
        method: editing ? "PUT" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: editing ? form.id : undefined, name: form.name, config: form.config, isDefault: form.isDefault }),
      });
      const data = await res.json();
      if (!res.ok) {
        const details = Object.values(data.issues?.fieldErrors ?? {}).flat().join(" ");
        setError([data.error, details].filter(Boolean).join(" ") || "Errore salvataggio");
        return;
      }
      const refreshed = await fetch("/api/settings/payroll-import/profiles");
      const items = await refreshed.json() as PayrollProfile[];
      setProfiles(items);
      const saved = items.find((item) => item.id === data.id) ?? data;
      setForm(cloneProfile(saved));
      setDirty(false);
      toast.success("Profilo salvato");
    } catch {
      setError("Salvataggio non riuscito. Controlla la connessione e riprova.");
    } finally {
      setSaving(false);
    }
  }

  if (loading) return <p className="text-sm text-on-surface-variant">Caricamento…</p>;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap gap-4 text-sm">
        <Link href="/settings/payroll-import" className="text-primary hover:text-primary-container">← Nuovo import</Link>
        <Link href="/settings" className="text-primary hover:text-primary-container">Impostazioni</Link>
      </div>
      <PageTitle icon={Settings2}>Profili import paghe</PageTitle>
      <p className="text-sm text-on-surface-variant">
        Configura come il tenant interpreta i tabulati PDF. Il profilo predefinito viene proposto durante l’import.
      </p>

      <div className="grid items-start gap-6 lg:grid-cols-[280px_minmax(0,1fr)]">
        <aside className="rounded-xl border border-outline-variant/30 bg-surface-container-lowest p-3 shadow-card">
          <div className="flex items-center justify-between gap-2 px-1 pb-3">
            <h2 className="text-sm font-semibold text-on-surface">Registro profili</h2>
            <button type="button" onClick={newProfile} className="min-h-11 rounded-lg px-3 text-sm font-semibold text-primary hover:bg-surface-container-low focus-visible:ring-2 focus-visible:ring-primary/40">
              Nuovo
            </button>
          </div>
          <div className="space-y-1" aria-label="Profili disponibili">
            {profiles.length === 0 && <p className="px-3 py-2 text-sm text-on-surface-variant">Nessun profilo nel tenant. Usa “Nuovo” per crearne uno.</p>}
            {profiles.map((profile) => (
              <button
                type="button"
                key={profile.id || "new"}
                onClick={() => selectProfile(profile)}
                aria-pressed={form?.id === profile.id && form.builtIn === profile.builtIn}
                className={`min-h-11 w-full rounded-lg border-l-2 px-3 py-2 text-left focus-visible:ring-2 focus-visible:ring-primary/40 ${form?.id === profile.id && form.builtIn === profile.builtIn ? "border-primary bg-primary-fixed/10" : "border-transparent hover:bg-surface-container-low"}`}
              >
                <span className="block break-words text-sm font-medium text-on-surface">{profile.name}</span>
                <span className="block text-xs text-on-surface-variant">
                  {profile.isDefault ? "Predefinito" : "Profilo tenant"}{profile.builtIn ? " · standard" : ""}
                </span>
              </button>
            ))}
          </div>
        </aside>

        {form && (
          <form onSubmit={handleSave} className="min-w-0 space-y-4">
            <Section title="Identità" description="Nome del profilo, ditta attesa e formato dei numeri">
              <TextField label="Nome profilo" name="name" value={form.name} onChange={(name) => { setForm({ ...form, name }); setDirty(true); }} />
              <TextField label="Codice ditta" name="companyCode" value={form.config.companyCode} mono onChange={(companyCode) => updateConfig({ companyCode })} />
              <label className="block text-sm font-medium text-on-surface">
                Locale numerico
                <select
                  name="numberLocale"
                  autoComplete="off"
                  value={form.config.numberLocale}
                  onChange={(event) => updateConfig({ numberLocale: event.target.value as PayrollProfileConfig["numberLocale"] })}
                  className={inputClass}
                >
                  <option value="it-IT">Italiano · 1.234,56</option>
                  <option value="en-US">Inglese · 1,234.56</option>
                </select>
              </label>
              <label className="flex min-h-11 items-center gap-3 self-end text-sm font-medium text-on-surface">
                <input
                  type="checkbox"
                  name="isDefault"
                  checked={form.isDefault}
                  disabled={form.isDefault}
                  onChange={(event) => { setForm({ ...form, isDefault: event.target.checked }); setDirty(true); }}
                  className="h-5 w-5 rounded border-outline-variant text-primary focus-visible:ring-2 focus-visible:ring-primary/40"
                />
                Profilo predefinito
              </label>
            </Section>

            <Section title="Azienda e intestazione" description="Espressioni regolari con gruppi di cattura: ditta nel gruppo 1, mese e anno nei gruppi 1 e 2">
              <div className="sm:col-span-2">
                <TextField label="Espressione ditta" name="companyPattern" value={form.config.companyPattern} mono onChange={(companyPattern) => updateConfig({ companyPattern })} />
              </div>
              <div className="sm:col-span-2">
                <TextField label="Espressione periodo" name="headerPattern" value={form.config.headerPattern} mono onChange={(headerPattern) => updateConfig({ headerPattern })} />
              </div>
            </Section>

            <Section title="Righe e categorie" description="Delimitatore, sequenza dei 4 blocchi e posizione dei valori">
              <TextField label="Delimitatore celle" name="rowDelimiter" value={form.config.rowDelimiter} mono onChange={(rowDelimiter) => updateConfig({ rowDelimiter })} />
              <TextField
                label="Ordine categorie · separato da virgole"
                name="categoryOrder"
                value={form.config.categoryOrder.join(", ")}
                mono
                onChange={(value) => updateConfig({ categoryOrder: value.split(",").map((code) => code.trim()) as PayrollProfileConfig["categoryOrder"] })}
              />
              {(Object.keys(form.config.categories) as (keyof PayrollProfileConfig["categories"])[]).map((key) => (
                <TextField key={key} label={`Codice ${categoryLabels[key]}`} name={`category-${key}`} value={form.config.categories[key]} mono onChange={(value) => updateCategory(key, value)} />
              ))}
              <TextField label="Colonna codice categoria" name="codeColumn" type="number" value={form.config.codeColumn} onChange={(value) => updateConfig({ codeColumn: Number(value) })} />
              <TextField label="Prima colonna valori" name="valuesColumn" type="number" value={form.config.valuesColumn} onChange={(value) => updateConfig({ valuesColumn: Number(value) })} />
            </Section>

            <Section title="Valori e dipendente" description="Indici relativi alla prima colonna valori e mapping dei dati anagrafici">
              {(Object.keys(form.config.valueIndexes) as (keyof PayrollProfileConfig["valueIndexes"])[]).map((key) => (
                <TextField key={key} label={`Indice ${valueLabels[key]}`} name={`value-${key}`} type="number" value={form.config.valueIndexes[key]} onChange={(value) => updateValueIndex(key, Number(value))} />
              ))}
              {(Object.keys(form.config.employeeFields) as (keyof PayrollProfileConfig["employeeFields"])[]).map((field) => (
                <div key={field} className="grid grid-cols-2 gap-3 rounded-lg bg-surface-container-low p-3 sm:col-span-2">
                  <TextField label={`${field} · categoria`} name={`${field}-category`} value={form.config.employeeFields[field].category} mono onChange={(value) => updateEmployeeField(field, "category", value)} />
                  <TextField label={`${field} · colonna`} name={`${field}-column`} type="number" value={form.config.employeeFields[field].column} onChange={(value) => updateEmployeeField(field, "column", Number(value))} />
                </div>
              ))}
            </Section>

            <div aria-live="polite">
              {error && <p role="alert" className="rounded-lg bg-error-container px-4 py-3 text-sm text-on-error-container">{error}</p>}
            </div>
            <div className="flex flex-wrap items-center gap-3">
              <button type="submit" disabled={saving} className="min-h-11 rounded-lg bg-primary px-5 text-sm font-semibold text-on-primary hover:bg-primary-container focus-visible:ring-2 focus-visible:ring-primary/40 disabled:opacity-60">
                {saving ? "Salvataggio…" : form.id && !form.builtIn ? "Salva profilo" : "Crea profilo"}
              </button>
              {form.builtIn && <p className="text-xs text-on-surface-variant">Il salvataggio crea una copia tenant del profilo standard</p>}
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
