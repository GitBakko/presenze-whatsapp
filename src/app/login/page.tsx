import type { Metadata } from "next";
import { LoginForm } from "@/components/LoginForm";
import { getTenantBrandingBySlug } from "@/lib/tenant-branding";
import { tenantIconMetadata } from "@/lib/tenant-icon-metadata";

interface LoginSearchParams {
  tenant?: string | string[];
}

function requestedSlug(params: LoginSearchParams) {
  return Array.isArray(params.tenant) ? params.tenant[0] : params.tenant;
}

async function resolveBrand(params: LoginSearchParams) {
  return getTenantBrandingBySlug(requestedSlug(params) ?? "epartner");
}

export async function generateMetadata({ searchParams }: { searchParams: Promise<LoginSearchParams> }): Promise<Metadata> {
  const brand = await resolveBrand(await searchParams);
  return {
    title: brand.appName,
    description: `${brand.name}, gestione presenze e risorse umane`,
    icons: tenantIconMetadata(brand),
  };
}

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<LoginSearchParams>;
}) {
  const params = await searchParams;
  const brand = await resolveBrand(params);
  return <LoginForm brand={brand} requestedTenantSlug={requestedSlug(params)} />;
}
