import { beforeEach, describe, expect, it, vi } from "vitest";

const readFile = vi.hoisted(() => vi.fn());
vi.mock("node:fs/promises", () => ({ readFile }));

import { GET } from "@/app/uploads/tenant-branding/[...path]/route";

const tenantId = "8cdb57ec-7af0-47b1-84e3-3d318e78a7de";

function request(path: string[]) {
  return GET(new Request("http://localhost/uploads/tenant-branding/asset"), {
    params: Promise.resolve({ path }),
  });
}

beforeEach(() => {
  readFile.mockReset();
});

describe("runtime tenant assets", () => {
  it("serves newly uploaded files with the correct content type", async () => {
    readFile.mockResolvedValue(Buffer.from([0x89, 0x50, 0x4e, 0x47]));
    const response = await request([tenantId, "logo.png"]);
    expect(response.status).toBe(200);
    expect(response.headers.get("content-type")).toBe("image/png");
    expect(response.headers.get("cache-control")).toBe("public, max-age=3600");
    expect(readFile).toHaveBeenCalledWith(expect.stringContaining(`tenant-branding`));
  });

  it("supports safe legacy tenant IDs such as ePartner", async () => {
    readFile.mockResolvedValue(Buffer.from([1]));
    const response = await request(["ePartner", "login-background.png"]);
    expect(response.status).toBe(200);
  });

  it("returns 404 for missing files", async () => {
    readFile.mockRejectedValue(Object.assign(new Error("missing"), { code: "ENOENT" }));
    const response = await request([tenantId, "favicon.ico"]);
    expect(response.status).toBe(404);
  });

  it("rejects invalid identifiers and path traversal before reading", async () => {
    for (const path of [["..", "logo.png"], [tenantId, "..%2Fsecret"], [tenantId, "secret.txt"], [tenantId, "logo.png", "extra"]]) {
      const response = await request(path);
      expect(response.status).toBe(404);
    }
    expect(readFile).not.toHaveBeenCalled();
  });
});
