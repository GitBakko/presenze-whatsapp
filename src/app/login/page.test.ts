import { beforeEach, describe, expect, it, vi } from "vitest";

const getBrand = vi.hoisted(() => vi.fn());
vi.mock("@/lib/tenant-branding", () => ({
  getTenantBrandingBySlug: getBrand,
}));

import LoginPage, { generateMetadata } from "@/app/login/page";

const brand = {
  id: "tenant-a",
  slug: "acme",
  name: "Acme",
  appName: "Acme HR",
  logoUrl: "/uploads/tenant-branding/acme/logo.png",
  logoDarkUrl: "/uploads/tenant-branding/acme/logo-dark.png",
  faviconUrl: "/uploads/tenant-branding/acme/favicon.png",
  backgroundUrl: null,
  accentColor: "#004253",
};

describe("login metadata", () => {
  beforeEach(() => {
    getBrand.mockReset();
  });

  it("uses the requested tenant name and favicon", async () => {
    getBrand.mockResolvedValue(brand);
    const metadata = await generateMetadata({ searchParams: Promise.resolve({ tenant: "acme" }) });
    expect(getBrand).toHaveBeenCalledWith("acme");
    expect(metadata.title).toBe("Acme HR");
    expect(metadata.icons).toEqual({
      icon: [{ url: brand.faviconUrl, type: "image/png" }],
      apple: [{ url: brand.logoUrl, type: "image/png" }],
    });
  });

  it("falls back to ePartner without a tenant", async () => {
    getBrand.mockResolvedValue({ ...brand, name: "ePartner", appName: "ePartner HR" });
    const metadata = await generateMetadata({ searchParams: Promise.resolve({}) });
    expect(metadata.title).toBe("ePartner HR");
    expect(getBrand).toHaveBeenCalledWith("epartner");
  });

  it("passes the requested tenant to the login form", async () => {
    getBrand.mockResolvedValue(brand);
    const page = await LoginPage({ searchParams: Promise.resolve({ tenant: "acme" }) });
    expect(page.props.requestedTenantSlug).toBe("acme");
  });
});
