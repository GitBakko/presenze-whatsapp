"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useSession } from "next-auth/react";
import { Building2, Image as ImageIcon, Palette, Plus } from "lucide-react";
import { toast } from "sonner";

interface TenantOption {
  id: string;
  slug: string;
  name: string;
  logoUrl: string | null;
  logoDarkUrl: string | null;
  faviconUrl: string | null;
  accentColor: string | null;
}

type AssetFiles = {
  logo: File | null;
  logoDark: File | null;
  favicon: File | null;
};

const inputClass = "mt-2 min-h-11 w-full rounded-sm border border-outline bg-surface-container-lowest px-3 text-base text-on-surface outline-2 outline-transparent outline-offset-[-3px] placeholder:text-on-surface-variant/70 hover:bg-surface-container-low focus-visible:outline-focus disabled:cursor-not-allowed disabled:opacity-50 sm:text-sm";
const labelClass = "block text-sm font-medium text-on-surface-variant";
const buttonClass = "inline-flex min-h-11 items-center justify-center gap-2 rounded-sm bg-primary px-4 text-sm font-medium text-on-primary transition-colors hover:bg-primary-container focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus disabled:cursor-not-allowed disabled:opacity-50";

function slugify(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 63);
}

export default function TenantsSettingsPage() {
  const { data: session, status } = useSession();
  const [tenants, setTenants] = useState<TenantOption[]>([]);
  const [name, setName] = useState("");
  const [slug, setSlug] = useState("");
  const [timezone, setTimezone] = useState("Europe/Rome");
  const [accentColor, setAccentColor] = useState("#004253");
  const [files, setFiles] = useState<AssetFiles>({ logo: null, logoDark: null, favicon: null });
  const [previews, setPreviews] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const slugEdited = useRef(false);

  const load = useCallback(async () => {
    const response = await fetch("/api/tenant");
    if (response.ok) setTenants(await response.json());
  }, []);

  useEffect(() => { void load(); }, [load]);

  useEffect(() => {
    const next: Record<string, string> = {};
    for (const kind of ["logo", "logoDark"] as const) {
      if (files[kind]) next[kind] = URL.createObjectURL(files[kind]!);
    }
    setPreviews(next);
    return () => Object.values(next).forEach((url) => URL.revokeObjectURL(url));
  }, [files]);

  if (status === "loading") {
    return <p role="status" className="text-sm text-on-surface-variant">Caricamento…</p>;
  }

  if (session?.user?.platformRole !== "ROOT") {
    return (
      <div className="max-w-2xl border-y border-outline-variant/60 py-6">
        <h1 className="font-display text-2xl font-semibold text-primary">Tenant e branding</h1>
        <p className="mt-3 text-sm text-on-surface-variant">Questa area è riservata agli amministratori root.</p>
      </div>
    );
  }

  const updateFile = (kind: keyof AssetFiles, file: File | null) => {
    setFiles((current) => ({ ...current, [kind]: file }));
  };

  const submit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      const body = new FormData();
      body.set("name", name.trim());
      body.set("slug", slugify(slug));
      body.set("timezone", timezone.trim());
      body.set("accentColor", accentColor);
      for (const kind of ["logo", "logoDark", "favicon"] as const) {
        if (files[kind]) body.set(kind, files[kind]!);
      }

      const response = await fetch("/api/tenant", { method: "POST", body });
      const created = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(created.error || "Creazione tenant non riuscita");

      const switched = await fetch("/api/tenant/switch", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ tenantId: created.id }),
      });
      if (!switched.ok) throw new Error("Tenant creato, ma impossibile attivarlo. Ricarica e selezionalo dal menu tenant.");

      toast.success(`${created.name} creato`);
      window.location.assign("/");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Creazione tenant non riuscita");
      setBusy(false);
    }
  };

  return (
    <div className="max-w-6xl space-y-8">
      <div>
        <h1 className="font-display text-2xl font-semibold tracking-tight text-primary">Tenant e branding</h1>
        <p className="mt-2 max-w-3xl text-sm text-on-surface-variant">
          Crea ambienti isolati con identità grafica propria. Il tuo account root sarà assegnato come proprietario del nuovo tenant.
        </p>
      </div>

      <section aria-labelledby="create-tenant-title" className="border-y border-outline-variant/60 py-6">
        <h2 id="create-tenant-title" className="flex items-center gap-2 font-display text-lg font-semibold text-on-surface">
          <Building2 className="h-5 w-5 text-primary" strokeWidth={1.5} aria-hidden="true" />
          Nuovo tenant
        </h2>
        <form onSubmit={submit} className="mt-6 space-y-6">
          <div className="grid gap-5 sm:grid-cols-2">
            <div>
              <label htmlFor="tenant-name" className={labelClass}>Nome organizzazione</label>
              <input
                id="tenant-name"
                name="name"
                type="text"
                autoComplete="organization"
                required
                maxLength={120}
                value={name}
                onChange={(event) => {
                  setName(event.target.value);
                  if (!slugEdited.current) setSlug(slugify(event.target.value));
                }}
                className={inputClass}
              />
            </div>
            <div>
              <label htmlFor="tenant-slug" className={labelClass}>Slug</label>
              <input
                id="tenant-slug"
                name="slug"
                type="text"
                autoComplete="off"
                required
                pattern="[a-z0-9]+(?:-[a-z0-9]+)*"
                maxLength={63}
                value={slug}
                onChange={(event) => {
                  slugEdited.current = true;
                  setSlug(slugify(event.target.value));
                }}
                className={inputClass}
              />
              <p className="mt-2 text-xs text-on-surface-variant">Lettere minuscole, numeri e trattini. Sarà usato anche negli URL di login.</p>
            </div>
            <div>
              <label htmlFor="tenant-timezone" className={labelClass}>Fuso orario</label>
              <input id="tenant-timezone" name="timezone" type="text" autoComplete="off" required maxLength={64} value={timezone} onChange={(event) => setTimezone(event.target.value)} className={inputClass} />
            </div>
            <div>
              <label htmlFor="tenant-accent" className={labelClass}>Colore primario</label>
              <div className="mt-2 flex min-h-11 items-center gap-3">
                <input id="tenant-accent" name="accentColor" type="color" value={accentColor} onChange={(event) => setAccentColor(event.target.value)} className="h-11 w-16 cursor-pointer rounded-sm border border-outline bg-surface-container-lowest p-1" />
                <span className="text-sm tabular-nums text-on-surface-variant">{accentColor.toUpperCase()}</span>
                <Palette className="h-4 w-4 text-muted" strokeWidth={1.5} aria-hidden="true" />
              </div>
            </div>
          </div>

          <fieldset className="border-t border-outline-variant/60 pt-5">
            <legend className="px-0 text-sm font-medium text-on-surface">Logo e asset grafici</legend>
            <p className="mt-2 text-sm text-on-surface-variant">PNG, JPEG o WebP fino a 2 MB. Favicon PNG o ICO fino a 512 KB. Se omessi, useremo gli asset ePartner.</p>
            <div className="mt-5 grid gap-5 lg:grid-cols-3">
              {([
                { kind: "logo" as const, id: "tenant-logo", label: "Logo principale", accept: "image/png,image/jpeg,image/webp" },
                { kind: "logoDark" as const, id: "tenant-logo-dark", label: "Logo per sfondi scuri", accept: "image/png,image/jpeg,image/webp" },
                { kind: "favicon" as const, id: "tenant-favicon", label: "Favicon", accept: "image/png,image/x-icon,image/vnd.microsoft.icon,.ico" },
              ]).map((asset) => (
                <div key={asset.kind} className="rounded-sm bg-surface-container-low p-4">
                  <label htmlFor={asset.id} className={labelClass}>{asset.label}</label>
                  {previews[asset.kind] && (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={previews[asset.kind]} alt={`Anteprima ${asset.label.toLowerCase()}`} className="mt-3 h-16 max-w-full object-contain object-left" />
                  )}
                  <input
                    id={asset.id}
                    name={asset.kind}
                    type="file"
                    accept={asset.accept}
                    onChange={(event) => updateFile(asset.kind, event.target.files?.[0] ?? null)}
                    className="mt-3 block w-full text-sm text-on-surface-variant file:mr-3 file:min-h-11 file:rounded-sm file:border-0 file:bg-surface-container-highest file:px-3 file:text-sm file:font-medium file:text-on-surface focus-visible:outline-focus"
                  />
                </div>
              ))}
            </div>
          </fieldset>

          {error && <p role="alert" className="text-sm font-medium text-error">{error}</p>}
          <div className="flex items-center gap-3 border-t border-outline-variant/60 pt-5">
            <button type="submit" disabled={busy} aria-busy={busy} className={buttonClass}>
              <Plus className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" />
              {busy ? "Creazione in corso…" : "Crea e attiva tenant"}
            </button>
            <ImageIcon className="h-4 w-4 text-muted" strokeWidth={1.5} aria-hidden="true" />
          </div>
        </form>
      </section>

      <section aria-labelledby="existing-tenants-title">
        <h2 id="existing-tenants-title" className="font-display text-lg font-semibold text-on-surface">Tenant disponibili</h2>
        <ul className="mt-4 divide-y divide-surface-container border-y border-outline-variant/60">
          {tenants.map((tenant) => (
            <li key={tenant.id} className="flex min-w-0 items-center gap-4 py-4">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={tenant.logoUrl ?? "/logo.svg"} alt="" className="h-10 w-16 shrink-0 object-contain object-left" />
              <div className="min-w-0">
                <p className="truncate text-sm font-medium text-on-surface">{tenant.name} HR</p>
                <p className="truncate text-xs text-on-surface-variant">{tenant.slug}</p>
              </div>
              {tenant.accentColor && <span className="ml-auto h-6 w-6 shrink-0 rounded-full border border-outline-variant" style={{ backgroundColor: tenant.accentColor }} aria-label={`Colore ${tenant.accentColor}`} />}
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
