import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

const checkAuth = vi.hoisted(() => vi.fn());
const findUser = vi.hoisted(() => vi.fn());
const createUser = vi.hoisted(() => vi.fn());
const updateUser = vi.hoisted(() => vi.fn());
const findMembership = vi.hoisted(() => vi.fn());
const createMembership = vi.hoisted(() => vi.fn());
const findTenant = vi.hoisted(() => vi.fn());
const sendMail = vi.hoisted(() => vi.fn());
vi.mock("@/lib/auth-guard", () => ({ checkAuth }));
vi.mock("@/lib/db", () => ({
  prisma: {
    user: { findFirst: findUser, create: createUser, update: updateUser },
    tenantMembership: { findFirst: findMembership, create: createMembership },
    tenant: { findFirst: findTenant },
  },
  getRequestTenantId: async () => "tenant-a",
}));
vi.mock("@/lib/mail-send", () => ({ sendMail }));
vi.mock("bcryptjs", () => ({ hash: vi.fn(async () => "temporary-hash") }));

import { POST } from "./route";

function request(emails: string) {
  return new NextRequest("http://localhost/api/settings/users/invite", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ emails, role: "EMPLOYEE" }),
  });
}

beforeEach(() => {
  vi.clearAllMocks();
  checkAuth.mockResolvedValue(null);
  findTenant.mockResolvedValue({ slug: "tenant-a", name: "Tenant A" });
  createUser.mockImplementation(({ data }) => Promise.resolve({ id: `id-${data.email}`, ...data }));
});

describe("bulk user invitations", () => {
  it("creates users with a temporary password and required first-access change", async () => {
    findUser.mockResolvedValue(null);
    sendMail.mockResolvedValue(true);

    const response = await POST(request("new.user@example.local"));
    const body = await response.json();

    expect(body.results).toEqual([{ email: "new.user@example.local", status: "created", emailSent: true }]);
    expect(createUser.mock.calls[0][0].data).toMatchObject({ active: true, mustChangePassword: true, role: "EMPLOYEE" });
    expect(createMembership.mock.calls[0][0].data).toMatchObject({ tenantId: "tenant-a", role: "EMPLOYEE", active: true });
  });

  it("links an existing account without resetting its password or sending another invitation", async () => {
    findUser.mockResolvedValue({ id: "existing-user", active: false });
    findMembership.mockResolvedValue(null);

    const response = await POST(request("existing@example.local"));
    const body = await response.json();

    expect(body.results).toEqual([{ email: "existing@example.local", status: "linked", emailSent: null }]);
    expect(createUser).not.toHaveBeenCalled();
    expect(sendMail).not.toHaveBeenCalled();
    expect(updateUser).toHaveBeenCalledWith({ where: { id: "existing-user" }, data: { active: true } });
  });
});
