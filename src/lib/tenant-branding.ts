import { cache } from "react";
import { auth } from "./auth";
import { getUnscopedPrisma } from "./db";
import { DEFAULT_TENANT_BRANDING, type TenantBranding } from "@/types/tenant";
import { toTenantBranding } from "./tenant-branding-core";

const brandSelect = {
  id: true,
  slug: true,
  name: true,
  logoUrl: true,
  logoDarkUrl: true,
  faviconUrl: true,
  backgroundUrl: true,
  accentColor: true,
} as const;

export const getTenantBrandingById = cache(async (tenantId: string): Promise<TenantBranding> => {
  const tenant = await getUnscopedPrisma().tenant.findFirst({
    where: { id: tenantId, status: "ACTIVE" },
    select: brandSelect,
  });
  return tenant ? toTenantBranding(tenant) : DEFAULT_TENANT_BRANDING;
});

export const getTenantBrandingBySlug = cache(async (slug: string): Promise<TenantBranding> => {
  const tenant = await getUnscopedPrisma().tenant.findFirst({
    where: { slug: slug.trim().toLowerCase(), status: "ACTIVE" },
    select: brandSelect,
  });
  return tenant ? toTenantBranding(tenant) : DEFAULT_TENANT_BRANDING;
});

export const getActiveTenantBranding = cache(async (): Promise<TenantBranding> => {
  const session = await auth();
  const tenantId = session?.user?.activeTenantId;
  return tenantId ? getTenantBrandingById(tenantId) : DEFAULT_TENANT_BRANDING;
});
