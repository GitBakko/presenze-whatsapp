import type { Metadata } from "next";
import type { TenantBranding } from "@/types/tenant";

export function tenantIconMetadata(brand: TenantBranding): NonNullable<Metadata["icons"]> {
  const faviconType = brand.faviconUrl.endsWith(".ico") ? "image/x-icon" : "image/png";
  const appleUrl = brand.logoUrl.endsWith(".png")
    ? brand.logoUrl
    : brand.faviconUrl.endsWith(".png")
      ? brand.faviconUrl
      : null;

  return {
    icon: [{ url: brand.faviconUrl, type: faviconType }],
    ...(appleUrl ? { apple: [{ url: appleUrl, type: "image/png" }] } : {}),
  };
}
