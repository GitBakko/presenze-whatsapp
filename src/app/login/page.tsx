import type { Metadata } from "next";
import { LoginForm } from "@/components/LoginForm";
import { getTenantBrandingBySlug } from "@/lib/tenant-branding";
import { DEFAULT_TENANT_BRANDING } from "@/types/tenant";
import { tenantIconMetadata } from "@/lib/tenant-icon-metadata";

interface LoginSearchParams {
  tenant?: string | string[];
}

async function resolveBrand(params: LoginSearchParams) {
  const slug = Array.isArray(params.tenant) ? params.tenant[0] : params.tenant;
  return slug ? getTenantBrandingBySlug(slug) : DEFAULT_TENANT_BRANDING;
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
  const brand = await resolveBrand(await searchParams);
  return <LoginForm brand={brand} />;
}
