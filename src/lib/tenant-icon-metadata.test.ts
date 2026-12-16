import { describe, expect, it } from "vitest";
import { tenantIconMetadata } from "./tenant-icon-metadata";
import { DEFAULT_TENANT_BRANDING } from "@/types/tenant";

describe("tenant icon metadata", () => {
  it("uses the tenant favicon and a PNG Apple icon when available", () => {
    const icons = tenantIconMetadata({
      ...DEFAULT_TENANT_BRANDING,
      logoUrl: "/tenant/logo.png",
      faviconUrl: "/tenant/favicon.ico",
    });
    expect(icons).toEqual({
      icon: [{ url: "/tenant/favicon.ico", type: "image/x-icon" }],
      apple: [{ url: "/tenant/logo.png", type: "image/png" }],
    });
  });

  it("recognizes versioned PNG and ICO URLs", () => {
    const icons = tenantIconMetadata({
      ...DEFAULT_TENANT_BRANDING,
      logoUrl: "/tenant/logo.jpg?v=2",
      faviconUrl: "/tenant/favicon.png?v=3",
    });
    expect(icons).toEqual({
      icon: [{ url: "/tenant/favicon.png?v=3", type: "image/png" }],
      apple: [{ url: "/tenant/favicon.png?v=3", type: "image/png" }],
    });
  });

  it("does not advertise an ICO as Apple touch icon", () => {
    const icons = tenantIconMetadata({
      ...DEFAULT_TENANT_BRANDING,
      logoUrl: "/tenant/logo.svg",
      faviconUrl: "/tenant/favicon.ico",
    });
    expect(icons).toEqual({ icon: [{ url: "/tenant/favicon.ico", type: "image/x-icon" }] });
  });
});
