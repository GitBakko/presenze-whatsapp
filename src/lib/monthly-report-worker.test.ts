import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const sendMail = vi.hoisted(() => vi.fn());
const findFirst = vi.hoisted(() => vi.fn());
const upsert = vi.hoisted(() => vi.fn());
const findMemberships = vi.hoisted(() => vi.fn());
const findTenants = vi.hoisted(() => vi.fn());
const findTenantBrand = vi.hoisted(() => vi.fn());
const settings = new Map<string, string>();
const admins: { id: string; email: string; name: string }[] = [];

vi.mock("./mail-send", () => ({ sendMail }));
vi.mock("./db", () => ({
  prisma: {
    appSetting: { findFirst, upsert },
    tenantMembership: { findMany: findMemberships },
    tenant: { findFirst: findTenantBrand },
  },
  getTenantId: () => "tenant-a",
  getUnscopedPrisma: () => ({ tenant: { findMany: findTenants, findFirst: findTenantBrand } }),
  runWithTenant: (_tenantId: string, callback: () => unknown) => callback(),
}));
vi.mock("./excel-presenze", () => ({
  buildPresenzeMonthData: vi.fn(async () => ({ employees: [] })),
  generatePresenzeXlsx: vi.fn(async () => new Uint8Array([1, 2, 3])),
  presenzeFilename: () => "presenze.xlsx",
}));
vi.mock("./mail-templates", () => ({
  monthlyReportEmail: () => ({ subject: "Report", text: "Report", html: "<p>Report</p>" }),
}));
vi.mock("./presenze/issues", () => ({ flattenIssues: () => [] }));
vi.mock("./presenze/pre-send-warning", () => ({ shouldWarnPreSend: () => false }));
vi.mock("./notifications-bus", () => ({ notificationsBus: { publish: vi.fn() } }));
vi.mock("./logger", () => ({ logger: { info: vi.fn(), warn: vi.fn(), error: vi.fn() } }));
vi.mock("./worker-metrics", () => ({
  recordRunning: vi.fn(),
  recordTick: vi.fn(),
  setStartedAt: vi.fn(),
}));

async function loadWorker() {
  return import("./monthly-report-worker");
}

async function startWorker() {
  const worker = await loadWorker();
  worker.ensureMonthlyReportWorkerStarted();
  await vi.advanceTimersByTimeAsync(5000);
  return worker;
}

function recipientKey(userId: string) {
  return `monthlyReportSent-2026-12-${userId}`;
}

beforeEach(() => {
  vi.clearAllMocks();
  settings.clear();
  admins.splice(0, admins.length, { id: "admin-a", email: "admin.a@example.local", name: "Admin A" });
  settings.set("monthlyReportEnabled", "true");
  settings.set("monthlyReportDay", "4");
  findFirst.mockImplementation(({ where }: { where: { key: string } }) => Promise.resolve(settings.has(where.key) ? { value: settings.get(where.key) } : null));
  upsert.mockImplementation(({ create, update }: { create: { key: string }; update: { value: string } }) => {
    settings.set(create.key, update.value);
    return Promise.resolve({});
  });
  findMemberships.mockImplementation(() => Promise.resolve(admins.map((user) => ({ user }))));
  findTenants.mockResolvedValue([{ id: "tenant-a" }]);
  findTenantBrand.mockResolvedValue({ name: "Tenant A", slug: "tenant-a" });
  vi.useFakeTimers();
  vi.setSystemTime(new Date(2026, 11, 4, 10, 0));
});

afterEach(() => {
  vi.clearAllTimers();
  vi.useRealTimers();
  vi.resetModules();
});

describe("monthly report delivery tracking", () => {
  it("does not mark the month as sent when every delivery fails", async () => {
    sendMail.mockResolvedValue(false);
    await startWorker();

    expect(sendMail).toHaveBeenCalledOnce();
    expect(settings.has("lastReportSent")).toBe(false);
    expect(settings.has(recipientKey("admin-a"))).toBe(false);
  });

  it("retries only failed recipients and closes the month after all succeed", async () => {
    admins.push({ id: "admin-b", email: "admin.b@example.local", name: "Admin B" });
    sendMail.mockImplementation(({ to }) => Promise.resolve(to === "admin.a@example.local"));
    await startWorker();

    expect(settings.get(recipientKey("admin-a"))).toBe("true");
    expect(settings.has(recipientKey("admin-b"))).toBe(false);
    expect(settings.has("lastReportSent")).toBe(false);
    expect(JSON.parse(settings.get("monthlyReportStatus-admin-b")!).lastError).toBe("Invio non riuscito");

    sendMail.mockClear();
    sendMail.mockResolvedValue(true);
    await vi.advanceTimersByTimeAsync(60 * 60 * 1000);

    expect(sendMail).toHaveBeenCalledOnce();
    expect(sendMail.mock.calls[0][0].to).toBe("admin.b@example.local");
    expect(settings.get(recipientKey("admin-b"))).toBe("true");
    expect(settings.get("lastReportSent")).toBe("2026-12");
    expect(JSON.parse(settings.get("monthlyReportStatus-admin-b")!).lastError).toBeNull();
  });

  it("waits for recipients instead of closing a month with no admins", async () => {
    admins.splice(0);
    await startWorker();
    expect(sendMail).not.toHaveBeenCalled();
    expect(settings.has("lastReportSent")).toBe(false);

    admins.push({ id: "admin-b", email: "admin.b@example.local", name: "Admin B" });
    sendMail.mockResolvedValue(true);
    await vi.advanceTimersByTimeAsync(60 * 60 * 1000);

    expect(sendMail).toHaveBeenCalledOnce();
    expect(settings.get(recipientKey("admin-b"))).toBe("true");
    expect(settings.get("lastReportSent")).toBe("2026-12");
  });

  it("keeps manual send-now independent from automatic delivery markers", async () => {
    settings.set(recipientKey("admin-a"), "true");
    sendMail.mockResolvedValue(true);
    const worker = await loadWorker();

    expect(await worker.triggerMonthlyReportNow()).toBe(1);
    expect(sendMail).toHaveBeenCalledOnce();
    expect(settings.has("lastReportSent")).toBe(false);
  });

  it("retries only the requested recipient and records the outcome", async () => {
    admins.push({ id: "admin-b", email: "admin.b@example.local", name: "Admin B" });
    sendMail.mockResolvedValue(true);
    const worker = await loadWorker();

    expect(await worker.retryMonthlyReportRecipient("admin-b")).toBe(1);
    expect(sendMail).toHaveBeenCalledOnce();
    expect(sendMail.mock.calls[0][0].to).toBe("admin.b@example.local");
    expect(settings.has(recipientKey("admin-a"))).toBe(false);
    expect(JSON.parse(settings.get("monthlyReportStatus-admin-b")!).lastSuccessAt).toBeTruthy();
  });
});
