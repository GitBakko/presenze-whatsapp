import type { Metadata } from "next";
import { RecoveryForm } from "@/components/RecoveryForm";
import { getTenantBrandingBySlug } from "@/lib/tenant-branding";
import { tenantIconMetadata } from "@/lib/tenant-icon-metadata";

interface RecoverySearchParams {
  tenant?: string | string[];
}

function requestedSlug(params: RecoverySearchParams) {
  return Array.isArray(params.tenant) ? params.tenant[0] : params.tenant;
}

async function resolveBrand(params: RecoverySearchParams) {
  return getTenantBrandingBySlug(requestedSlug(params) ?? "epartner");
}

export async function generateMetadata({ searchParams }: { searchParams: Promise<RecoverySearchParams> }): Promise<Metadata> {
  const brand = await resolveBrand(await searchParams);
  return { title: `Recupero password — ${brand.appName}`, icons: tenantIconMetadata(brand) };
}

export default async function RecoveryPage({ searchParams }: { searchParams: Promise<RecoverySearchParams> }) {
  const params = await searchParams;
  const brand = await resolveBrand(params);
  return <RecoveryForm brand={brand} requestedTenantSlug={requestedSlug(params)} />;
}
