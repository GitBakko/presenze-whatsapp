import { beforeEach, describe, expect, it, vi } from "vitest";

const h = vi.hoisted(() => ({
  user: { id: "root-1", platformRole: "ROOT" },
  findFirst: vi.fn(),
  update: vi.fn(),
  saveAsset: vi.fn(),
}));

vi.mock("@/lib/auth-guard", () => ({
  checkAuthAny: vi.fn(async () => h.user),
  isAuthUser: () => true,
}));
vi.mock("@/lib/db", () => ({
  getUnscopedPrisma: () => ({ tenant: { findFirst: h.findFirst, update: h.update } }),
}));
vi.mock("@/lib/tenant-assets", () => ({ saveTenantAsset: h.saveAsset }));

import { PUT } from "@/app/api/tenant/[id]/route";

const existing = {
  id: "tenant-a",
  slug: "acme",
  name: "Acme",
  timezone: "Europe/Rome",
  logoUrl: null,
  logoDarkUrl: null,
  faviconUrl: null,
  backgroundUrl: null,
  accentColor: "#004253",
};

beforeEach(() => {
  vi.clearAllMocks();
  h.user.platformRole = "ROOT";
  h.findFirst.mockResolvedValue(existing);
  h.update.mockImplementation(async ({ data }) => ({ ...existing, ...data }));
  h.saveAsset.mockResolvedValue(null);
});

describe("tenant update API", () => {
  it("updates editable fields and stores an optional login background", async () => {
    const form = new FormData();
    form.set("name", "Acme Italia");
    form.set("timezone", "Europe/Rome");
    form.set("accentColor", "#004253");
    form.set("loginBackground", new File([new Uint8Array([0x89, 0x50])], "background.png", { type: "image/png" }));
    h.saveAsset.mockImplementation(async (_id, kind) => kind === "loginBackground" ? "/uploads/tenant-branding/tenant-a/login-background.png" : null);
    const request = new Request("http://localhost/api/tenant/tenant-a", { method: "PUT", body: form }) as never;

    const response = await PUT(request, { params: Promise.resolve({ id: "tenant-a" }) });
    expect(response.status).toBe(200);
    expect(h.update).toHaveBeenCalledWith({
      where: { id: "tenant-a" },
      data: expect.objectContaining({
        name: "Acme Italia",
        backgroundUrl: "/uploads/tenant-branding/tenant-a/login-background.png",
      }),
    });
  });

  it("can remove the background without replacing other assets", async () => {
    const form = new FormData();
    form.set("name", "Acme");
    form.set("timezone", "Europe/Rome");
    form.set("accentColor", "#004253");
    form.set("removeBackground", "1");
    const request = new Request("http://localhost/api/tenant/tenant-a", { method: "PUT", body: form }) as never;

    await PUT(request, { params: Promise.resolve({ id: "tenant-a" }) });
    expect(h.update).toHaveBeenCalledWith({
      where: { id: "tenant-a" },
      data: expect.objectContaining({ backgroundUrl: null }),
    });
  });

  it("denies updates to non-root users", async () => {
    h.user.platformRole = "USER";
    const response = await PUT(new Request("http://localhost", { method: "PUT", body: new FormData() }) as never, { params: Promise.resolve({ id: "tenant-a" }) });
    expect(response.status).toBe(403);
    expect(h.update).not.toHaveBeenCalled();
  });
});
