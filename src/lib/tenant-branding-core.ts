import { DEFAULT_TENANT_BRANDING, type TenantBranding } from "@/types/tenant";

export interface TenantBrandRow {
  id: string;
  slug: string;
  name: string;
  logoUrl: string | null;
  logoDarkUrl: string | null;
  faviconUrl: string | null;
  backgroundUrl: string | null;
  accentColor: string | null;
}

export function toTenantBranding(tenant: TenantBrandRow): TenantBranding {
  return {
    id: tenant.id,
    slug: tenant.slug,
    name: tenant.name,
    appName: `${tenant.name} HR`,
    logoUrl: tenant.logoUrl ?? DEFAULT_TENANT_BRANDING.logoUrl,
    logoDarkUrl: tenant.logoDarkUrl ?? tenant.logoUrl ?? DEFAULT_TENANT_BRANDING.logoDarkUrl,
    faviconUrl: tenant.faviconUrl ?? DEFAULT_TENANT_BRANDING.faviconUrl,
    backgroundUrl: tenant.backgroundUrl ?? null,
    accentColor: tenant.accentColor,
  };
}
