import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

const checkAuthAny = vi.hoisted(() => vi.fn());
const update = vi.hoisted(() => vi.fn());
vi.mock("@/lib/auth-guard", () => ({
  checkAuthAny,
  isAuthUser: (value: unknown) => !(value instanceof Response),
}));
vi.mock("@/lib/db", () => ({ prisma: { user: { update } } }));
vi.mock("bcryptjs", () => ({ hash: vi.fn(async () => "new-hash") }));

import { POST } from "./route";

function request(body: unknown) {
  return new NextRequest("http://localhost/api/account/change-password", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
}

beforeEach(() => {
  vi.clearAllMocks();
});

describe("change password", () => {
  it("requires an authenticated user", async () => {
    const denied = Response.json({ error: "Non autorizzato" }, { status: 401 });
    checkAuthAny.mockResolvedValue(denied);
    const response = await POST(request({ password: "new-password", confirmPassword: "new-password" }));
    expect(response).toBe(denied);
    expect(update).not.toHaveBeenCalled();
  });

  it("rejects mismatched confirmation", async () => {
    checkAuthAny.mockResolvedValue({ id: "user-1" });
    const response = await POST(request({ password: "new-password", confirmPassword: "different" }));
    expect(response.status).toBe(400);
    expect(update).not.toHaveBeenCalled();
  });

  it("changes the password without requiring the old one and clears the mandatory flag", async () => {
    checkAuthAny.mockResolvedValue({ id: "user-1" });
    const response = await POST(request({ password: "new-password", confirmPassword: "new-password" }));

    expect(response.status).toBe(200);
    expect(update).toHaveBeenCalledWith({
      where: { id: "user-1" },
      data: { passwordHash: "new-hash", mustChangePassword: false },
    });
  });
});
