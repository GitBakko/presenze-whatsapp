import { beforeEach, describe, expect, it, vi } from "vitest";

const h = vi.hoisted(() => ({
  auth: vi.fn(),
  enter: vi.fn(),
  brand: vi.fn(),
  redirect: vi.fn(),
}));

vi.mock("@/lib/auth", () => ({ auth: h.auth }));
vi.mock("@/lib/tenant-context", () => ({ enterTenantContext: h.enter }));
vi.mock("@/lib/tenant-branding", () => ({ getTenantBrandingById: h.brand }));
vi.mock("next/navigation", () => ({ redirect: h.redirect }));
vi.mock("next-auth/react", () => ({ SessionProvider: ({ children }: { children: React.ReactNode }) => children }));
vi.mock("@/components/DashboardShell", () => ({
  DashboardShell: ({ children }: { children: React.ReactNode }) => children,
}));

import DashboardLayout from "@/app/(dashboard)/layout";

describe("dashboard tenant context", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    h.auth.mockResolvedValue({ user: { activeTenantId: "tenant-b" } });
    h.brand.mockResolvedValue({ id: "tenant-b", name: "Tenant B", appName: "Tenant B HR" });
  });

  it("loads branding for the active session tenant", async () => {
    await DashboardLayout({ children: null });
    expect(h.brand).toHaveBeenCalledWith("tenant-b");
    expect(h.enter).not.toHaveBeenCalled();
  });
});
