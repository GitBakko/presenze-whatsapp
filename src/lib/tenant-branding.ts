import { cache } from "react";
import { auth } from "./auth";
import { getUnscopedPrisma } from "./db";
import { DEFAULT_TENANT_BRANDING, type TenantBranding } from "@/types/tenant";

interface TenantBrandRow {
  id: string;
  slug: string;
  name: string;
  logoUrl: string | null;
  logoDarkUrl: string | null;
  faviconUrl: string | null;
  accentColor: string | null;
}

const brandSelect = {
  id: true,
  slug: true,
  name: true,
  logoUrl: true,
  logoDarkUrl: true,
  faviconUrl: true,
  accentColor: true,
} as const;

function toBranding(tenant: TenantBrandRow): TenantBranding {
  return {
    id: tenant.id,
    slug: tenant.slug,
    name: tenant.name,
    appName: `${tenant.name} HR`,
    logoUrl: tenant.logoUrl ?? DEFAULT_TENANT_BRANDING.logoUrl,
    logoDarkUrl: tenant.logoDarkUrl ?? tenant.logoUrl ?? DEFAULT_TENANT_BRANDING.logoDarkUrl,
    faviconUrl: tenant.faviconUrl ?? DEFAULT_TENANT_BRANDING.faviconUrl,
    accentColor: tenant.accentColor,
  };
}

export const getTenantBrandingById = cache(async (tenantId: string): Promise<TenantBranding> => {
  const tenant = await getUnscopedPrisma().tenant.findFirst({
    where: { id: tenantId, status: "ACTIVE" },
    select: brandSelect,
  });
  return tenant ? toBranding(tenant) : DEFAULT_TENANT_BRANDING;
});

export const getTenantBrandingBySlug = cache(async (slug: string): Promise<TenantBranding> => {
  const tenant = await getUnscopedPrisma().tenant.findFirst({
    where: { slug: slug.trim().toLowerCase(), status: "ACTIVE" },
    select: brandSelect,
  });
  return tenant ? toBranding(tenant) : DEFAULT_TENANT_BRANDING;
});

export const getActiveTenantBranding = cache(async (): Promise<TenantBranding> => {
  const session = await auth();
  const tenantId = session?.user?.activeTenantId;
  return tenantId ? getTenantBrandingById(tenantId) : DEFAULT_TENANT_BRANDING;
});
