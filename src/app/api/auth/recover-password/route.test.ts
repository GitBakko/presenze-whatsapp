import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
import { _resetBucketsForTest } from "@/lib/rate-limit";

const findFirst = vi.hoisted(() => vi.fn());
const update = vi.hoisted(() => vi.fn());
const sendMail = vi.hoisted(() => vi.fn());
vi.mock("@/lib/db", () => ({ getUnscopedPrisma: () => ({ user: { findFirst, update } }) }));
vi.mock("bcryptjs", () => ({ hash: vi.fn(async () => "hashed-temporary") }));
vi.mock("@/lib/mail-send", () => ({ sendMail }));

import { POST } from "./route";

function request(email: string) {
  return new NextRequest("http://localhost/api/auth/recover-password", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email }),
  });
}

beforeEach(() => {
  vi.clearAllMocks();
  _resetBucketsForTest();
});

describe("password recovery", () => {
  it("returns the same accepted response for an unknown account without changing passwords", async () => {
    findFirst.mockResolvedValue(null);
    const response = await POST(request("unknown@example.local"));

    expect(response.status).toBe(202);
    expect(update).not.toHaveBeenCalled();
    expect(sendMail).not.toHaveBeenCalled();
  });

  it("sets a temporary password and requires a change at first access", async () => {
    findFirst.mockResolvedValue({ id: "user-1", email: "user@example.local", name: "Mario", active: true, passwordHash: "old-hash", mustChangePassword: false });
    sendMail.mockResolvedValue(true);

    const response = await POST(request("USER@example.local"));
    expect(response.status).toBe(202);
    expect(update).toHaveBeenCalledWith({
      where: { id: "user-1" },
      data: { passwordHash: "hashed-temporary", mustChangePassword: true },
    });
    expect(sendMail.mock.calls[0][0].text).toContain("password temporanea");
  });

  it("restores the previous credentials if the temporary email cannot be sent", async () => {
    findFirst.mockResolvedValue({ id: "user-1", email: "user@example.local", name: "Mario", active: true, passwordHash: "old-hash", mustChangePassword: false });
    sendMail.mockResolvedValue(false);

    const response = await POST(request("user@example.local"));
    expect(response.status).toBe(202);
    expect(update).toHaveBeenLastCalledWith({
      where: { id: "user-1" },
      data: { passwordHash: "old-hash", mustChangePassword: false },
    });
  });
});
