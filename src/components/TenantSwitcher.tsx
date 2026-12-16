"use client";

import { useEffect, useRef, useState } from "react";
import { Check, ChevronDown } from "lucide-react";
import { DEFAULT_TENANT_BRANDING, type TenantChoice } from "@/types/tenant";

interface TenantSwitcherProps {
  tenants: TenantChoice[];
  value: string;
  onChange: (tenantId: string) => void;
  disabled?: boolean;
  label?: string;
  className?: string;
}

export function TenantSwitcher({ tenants, value, onChange, disabled = false, label = "Tenant attivo", className = "" }: TenantSwitcherProps) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const active = tenants.find((tenant) => tenant.id === value) ?? tenants[0];

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (event: PointerEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) setOpen(false);
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        setOpen(false);
        buttonRef.current?.focus();
        return;
      }
      if (!["ArrowDown", "ArrowUp", "Home", "End"].includes(event.key)) return;
      event.preventDefault();
      const options = Array.from(rootRef.current?.querySelectorAll<HTMLButtonElement>("[role='option']") ?? []);
      if (!options.length) return;
      const currentIndex = options.indexOf(document.activeElement as HTMLButtonElement);
      const nextIndex = event.key === "Home" ? 0 : event.key === "End" ? options.length - 1 : event.key === "ArrowDown" ? Math.min(currentIndex + 1, options.length - 1) : Math.max(currentIndex - 1, 0);
      options[nextIndex]?.focus();
    };
    document.addEventListener("pointerdown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [open]);

  if (!active) return null;

  return (
    <div ref={rootRef} className={`relative ${className}`}>
      <button
        ref={buttonRef}
        type="button"
        disabled={disabled}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label={label}
        onClick={() => {
          if (!open) {
            requestAnimationFrame(() => rootRef.current?.querySelector<HTMLButtonElement>("[aria-selected='true']")?.focus());
          }
          setOpen((current) => !current);
        }}
        className="flex min-h-11 min-w-0 items-center gap-2 rounded-card border border-rule bg-paper px-2 text-sm text-ink transition-colors hover:bg-paper-2 focus-visible:outline-focus disabled:cursor-not-allowed disabled:opacity-55"
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={active.faviconUrl || DEFAULT_TENANT_BRANDING.faviconUrl} alt="" className="h-5 w-5 shrink-0 object-contain" />
        <span className="max-w-32 truncate sm:max-w-48">{active.name}</span>
        <ChevronDown className="h-4 w-4 shrink-0 text-muted" strokeWidth={1.5} aria-hidden="true" />
      </button>

      {open && (
        <div role="listbox" aria-label={label} className="absolute right-0 z-50 mt-2 max-h-80 w-72 max-w-[calc(100vw-2rem)] overflow-y-auto overscroll-contain rounded-card border border-rule bg-paper p-1 shadow-elevated">
          {tenants.map((tenant) => {
            const selected = tenant.id === active.id;
            return (
              <button
                key={tenant.id}
                type="button"
                role="option"
                aria-selected={selected}
                onClick={() => {
                  onChange(tenant.id);
                  setOpen(false);
                  buttonRef.current?.focus();
                }}
                className={`flex min-h-11 w-full items-center gap-3 rounded-sm px-3 text-left text-sm transition-colors focus-visible:outline-focus ${selected ? "bg-paper-3 font-medium text-ink" : "text-ink-2 hover:bg-paper-2 hover:text-ink"}`}
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={tenant.faviconUrl || DEFAULT_TENANT_BRANDING.faviconUrl} alt="" className="h-5 w-5 shrink-0 object-contain" />
                <span className="min-w-0 flex-1 truncate whitespace-nowrap" title={tenant.name}>{tenant.name}</span>
                {selected && <Check className="h-4 w-4 shrink-0 text-primary" strokeWidth={1.5} aria-hidden="true" />}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
