import { beforeEach, describe, expect, it, vi } from "vitest";

const h = vi.hoisted(() => ({
  user: { id: "root-1", platformRole: "ROOT" },
  tenantCreate: vi.fn(),
  membershipCreate: vi.fn(),
  transaction: vi.fn(),
  saveAsset: vi.fn(),
  removeAssets: vi.fn(),
}));

vi.mock("@/lib/auth-guard", () => ({
  checkAuthAny: vi.fn(async () => h.user),
  isAuthUser: () => true,
}));

vi.mock("@/lib/db", () => ({
  getUnscopedPrisma: () => ({
    $transaction: h.transaction,
  }),
}));

vi.mock("@/lib/tenant-assets", () => ({
  saveTenantAsset: h.saveAsset,
  removeTenantAssets: h.removeAssets,
}));

import { POST } from "@/app/api/tenant/route";

function jsonRequest(body: unknown): import("next/server").NextRequest {
  return new Request("http://localhost/api/tenant", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  }) as unknown as import("next/server").NextRequest;
}

beforeEach(() => {
  vi.clearAllMocks();
  h.user.platformRole = "ROOT";
  h.transaction.mockImplementation(async (callback) => callback({
    tenant: { create: h.tenantCreate },
    tenantMembership: { create: h.membershipCreate },
  }));
  h.tenantCreate.mockImplementation(async ({ data }) => data);
  h.membershipCreate.mockResolvedValue({});
  h.saveAsset.mockResolvedValue(null);
  h.removeAssets.mockResolvedValue(undefined);
});

describe("tenant creation API", () => {
  it("creates a tenant and the root OWNER membership", async () => {
    const response = await POST(jsonRequest({ slug: "Acme", name: "Acme" }));
    expect(response.status).toBe(201);
    expect(h.tenantCreate).toHaveBeenCalledWith({
      data: expect.objectContaining({
        slug: "acme",
        name: "Acme",
        timezone: "Europe/Rome",
        accentColor: null,
      }),
      select: expect.any(Object),
    });
    expect(h.membershipCreate).toHaveBeenCalledWith({
      data: { tenantId: expect.any(String), userId: "root-1", role: "OWNER" },
    });
  });

  it("rejects invalid timezones before touching the database", async () => {
    const response = await POST(jsonRequest({ slug: "acme", name: "Acme", timezone: "Not/AZone" }));
    expect(response.status).toBe(400);
    expect(h.transaction).not.toHaveBeenCalled();
  });

  it("forwards validated brand assets from multipart forms", async () => {
    const form = new FormData();
    form.set("slug", "acme");
    form.set("name", "Acme");
    form.set("timezone", "Europe/Rome");
    form.set("accentColor", "#004253");
    form.set("logo", new File([new Uint8Array([0x89, 0x50, 0x4e, 0x47])], "logo.png", { type: "image/png" }));
    const request = new Request("http://localhost/api/tenant", { method: "POST", body: form }) as unknown as import("next/server").NextRequest;
    h.saveAsset.mockResolvedValue("/uploads/tenant-branding/acme/logo.png");

    const response = await POST(request);
    expect(response.status).toBe(201);
    expect(h.saveAsset).toHaveBeenCalledTimes(3);
    expect(h.tenantCreate).toHaveBeenCalledWith({
      data: expect.objectContaining({
        accentColor: "#004253",
        logoUrl: "/uploads/tenant-branding/acme/logo.png",
      }),
      select: expect.any(Object),
    });
  });

  it("denies creation to non-root users", async () => {
    h.user.platformRole = "USER";
    const response = await POST(jsonRequest({ slug: "acme", name: "Acme" }));
    expect(response.status).toBe(403);
    expect(h.transaction).not.toHaveBeenCalled();
  });
});
