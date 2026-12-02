export interface TenantBranding {
  id: string;
  slug: string;
  name: string;
  appName: string;
  logoUrl: string;
  logoDarkUrl: string;
  faviconUrl: string;
  backgroundUrl: string | null;
  accentColor: string | null;
}

export interface TenantChoice extends TenantBranding {
  role?: string;
  employeeId?: string | null;
}

export const DEFAULT_TENANT_BRANDING: TenantBranding = {
  id: "ePartner",
  slug: "epartner",
  name: "ePartner",
  appName: "ePartner HR",
  logoUrl: "/logo.svg",
  logoDarkUrl: "/logo-dark.svg",
  faviconUrl: "/favicon.png",
  backgroundUrl: null,
  accentColor: null,
};
