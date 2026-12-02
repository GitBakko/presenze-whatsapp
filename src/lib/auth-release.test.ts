import { beforeEach, describe, expect, it, vi } from "vitest";
import type { Session } from "next-auth";
import type { JWT } from "next-auth/jwt";

type SessionCallback = (args: { session: Session; token: JWT }) => Promise<Session | null>;
type CapturedConfig = { callbacks: { session: SessionCallback } };

const h = vi.hoisted(() => ({
  config: undefined as CapturedConfig | undefined,
}));

vi.mock("next-auth", () => ({
  default: vi.fn((config) => {
    h.config = config;
    return { handlers: {}, signIn: vi.fn(), signOut: vi.fn(), auth: vi.fn(), unstable_update: vi.fn() };
  }),
}));
vi.mock("next-auth/providers/credentials", () => ({ default: vi.fn((config) => config) }));
vi.mock("./db", () => ({ getUnscopedPrisma: vi.fn() }));
vi.mock("./tenant-access", () => ({ normalizeEffectiveRole: vi.fn(), resolveTenantAccess: vi.fn() }));
vi.mock("./release", () => ({ getReleaseId: () => "build-b" }));

import { jwtCallback } from "./auth";

const baseSession = {
  user: {
    id: "user-1",
    email: "root@example.local",
    name: "Root",
    role: "ADMIN",
    active: true,
    employeeId: null,
    activeTenantId: "tenant-a",
    tenantRole: "OWNER",
    platformRole: "ROOT",
  },
} as Session;

beforeEach(() => {
  vi.clearAllMocks();
});

describe("release session invalidation", () => {
  it("rejects sessions created by a previous build", async () => {
    const callback = h.config!.callbacks.session;
    expect(await callback({ session: baseSession, token: { ...baseSession.user, releaseId: "build-a" } as JWT })).toBeNull();
  });

  it("rejects legacy sessions without a release ID", async () => {
    const callback = h.config!.callbacks.session;
    expect(await callback({ session: baseSession, token: { ...baseSession.user } as JWT })).toBeNull();
  });

  it("keeps sessions belonging to the current build", async () => {
    const callback = h.config!.callbacks.session;
    const result = await callback({ session: baseSession, token: { ...baseSession.user, releaseId: "build-b" } as JWT });
    expect(result?.user.activeTenantId).toBe("tenant-a");
    expect(result?.user.platformRole).toBe("ROOT");
  });

  it("marks new logins with the current build ID", async () => {
    const result = await jwtCallback({ token: {}, user: baseSession.user } as never);
    expect(result?.releaseId).toBe("build-b");
  });
});
