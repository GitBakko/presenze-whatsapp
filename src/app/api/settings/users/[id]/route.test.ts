import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

const checkAuth = vi.hoisted(() => vi.fn());
const findFirst = vi.hoisted(() => vi.fn());
const update = vi.hoisted(() => vi.fn());
const hash = vi.hoisted(() => vi.fn());
vi.mock("@/lib/auth-guard", () => ({ checkAuth }));
vi.mock("@/lib/db", () => ({ prisma: { user: { findFirst, update } }, getRequestTenantId: async () => "tenant-a" }));
vi.mock("bcryptjs", () => ({ hash }));

import { PUT } from "./route";

function request(password: string) {
  return new NextRequest("http://localhost/api/settings/users/user-1", {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ password }),
  });
}

beforeEach(() => {
  vi.clearAllMocks();
  checkAuth.mockResolvedValue(null);
  findFirst.mockResolvedValue({ id: "user-1" });
  update.mockResolvedValue({ name: "Mario", email: "user@example.local" });
  hash.mockResolvedValue("temporary-hash");
});

describe("admin password reset", () => {
  it("sets a temporary password without an old-password field", async () => {
    const response = await PUT(request("temporary-password"), { params: Promise.resolve({ id: "user-1" }) });

    expect(response.status).toBe(200);
    expect(update).toHaveBeenCalledWith({
      where: { id: "user-1" },
      data: { passwordHash: "temporary-hash", mustChangePassword: true },
    });
  });

  it("rejects short passwords", async () => {
    const response = await PUT(request("short"), { params: Promise.resolve({ id: "user-1" }) });
    expect(response.status).toBe(400);
    expect(hash).not.toHaveBeenCalled();
    expect(update).not.toHaveBeenCalled();
  });
});
