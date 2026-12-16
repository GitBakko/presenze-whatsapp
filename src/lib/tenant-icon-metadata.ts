import type { Metadata } from "next";
import type { TenantBranding } from "@/types/tenant";

export function tenantIconMetadata(brand: TenantBranding): NonNullable<Metadata["icons"]> {
  const logoPath = brand.logoUrl.split(/[?#]/)[0];
  const faviconPath = brand.faviconUrl.split(/[?#]/)[0];
  const faviconType = faviconPath.endsWith(".ico") ? "image/x-icon" : "image/png";
  const appleUrl = logoPath.endsWith(".png")
    ? brand.logoUrl
    : faviconPath.endsWith(".png")
      ? brand.faviconUrl
      : null;

  return {
    icon: [{ url: brand.faviconUrl, type: faviconType }],
    ...(appleUrl ? { apple: [{ url: appleUrl, type: "image/png" }] } : {}),
  };
}
