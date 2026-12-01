import { LoginForm } from "@/components/LoginForm";
import { getTenantBrandingBySlug } from "@/lib/tenant-branding";
import { DEFAULT_TENANT_BRANDING } from "@/types/tenant";

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ tenant?: string | string[] }>;
}) {
  const params = await searchParams;
  const slug = Array.isArray(params.tenant) ? params.tenant[0] : params.tenant;
  const brand = slug ? await getTenantBrandingBySlug(slug) : DEFAULT_TENANT_BRANDING;
  return <LoginForm brand={brand} />;
}
