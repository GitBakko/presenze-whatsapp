import { afterEach, describe, expect, it } from "vitest";
import { removeTenantAssets, saveTenantAsset } from "./tenant-assets";

const tenantId = "vitest-tenant-assets";
const png = new File([new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])], "logo.png", { type: "image/png" });

afterEach(async () => {
  await removeTenantAssets(tenantId);
});

describe("tenant assets", () => {
  it("stores a validated raster logo and versions its public URL on every save", async () => {
    const firstUrl = await saveTenantAsset(tenantId, "logo", png);
    const secondUrl = await saveTenantAsset(tenantId, "logo", png);

    expect(firstUrl).toMatch(new RegExp(`^/uploads/tenant-branding/${tenantId}/logo\\.png\\?v=[0-9a-f-]{36}$`));
    expect(secondUrl).toMatch(new RegExp(`^/uploads/tenant-branding/${tenantId}/logo\\.png\\?v=[0-9a-f-]{36}$`));
    expect(secondUrl).not.toBe(firstUrl);
  });

  it("rejects scriptable or unknown formats", async () => {
    const svg = new File(["<svg xmlns='http://www.w3.org/2000/svg'></svg>"], "logo.svg", { type: "image/svg+xml" });
    await expect(saveTenantAsset(tenantId, "logo", svg)).rejects.toThrow("Formato logo non valido");
  });

  it("rejects JPEG favicons and empty files", async () => {
    const jpeg = new File([new Uint8Array([0xff, 0xd8, 0xff])], "favicon.jpg", { type: "image/jpeg" });
    await expect(saveTenantAsset(tenantId, "favicon", jpeg)).rejects.toThrow("Formato favicon non valido");
    await expect(saveTenantAsset(tenantId, "logo", new File([], "empty.png"))).resolves.toBeNull();
  });
});
