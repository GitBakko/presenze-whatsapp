import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { getUnscopedPrisma, prisma, runWithTenant } from "./db";

const TENANT_A = "tenant-a";
const TENANT_B = "tenant-b";

async function cleanup() {
  const db = getUnscopedPrisma();
  await db.tenantMembership.deleteMany({ where: { tenantId: { in: [TENANT_A, TENANT_B] } } });
  await db.employee.deleteMany({ where: { tenantId: { in: [TENANT_A, TENANT_B] } } });
  await db.tenant.deleteMany({ where: { id: { in: [TENANT_A, TENANT_B] } } });
}

describe("tenant isolation on SQL Server", () => {
  beforeEach(async () => {
    await cleanup();
    const db = getUnscopedPrisma();
    await db.tenant.createMany({
      data: [
        { id: TENANT_A, slug: "tenant-a", name: "Tenant A" },
        { id: TENANT_B, slug: "tenant-b", name: "Tenant B" },
      ],
    });
  });

  afterAll(async () => {
    await cleanup();
    await getUnscopedPrisma().$disconnect();
  });

  it("scopes reads and create operations to the active tenant", async () => {
    await runWithTenant(TENANT_A, () => prisma.employee.create({ data: { name: "Mario" } }));
    await runWithTenant(TENANT_B, () => prisma.employee.create({ data: { name: "Mario" } }));

    const a = await runWithTenant(TENANT_A, () => prisma.employee.findMany());
    const b = await runWithTenant(TENANT_B, () => prisma.employee.findMany());
    expect(a).toHaveLength(1);
    expect(b).toHaveLength(1);
    expect(a[0].tenantId).toBe(TENANT_A);
    expect(b[0].tenantId).toBe(TENANT_B);
    expect(await getUnscopedPrisma().employee.count({ where: { tenantId: { in: [TENANT_A, TENANT_B] } } })).toBe(2);
  });

  it("does not update or delete another tenant's records", async () => {
    const other = await runWithTenant(TENANT_B, () => prisma.employee.create({ data: { name: "Luigi" } }));
    const updated = await runWithTenant(TENANT_A, () =>
      prisma.employee.updateMany({ where: { id: other.id }, data: { displayName: "wrong" } }),
    );
    expect(updated.count).toBe(0);
    await expect(runWithTenant(TENANT_A, () => prisma.employee.delete({ where: { id: other.id } }))).rejects.toMatchObject({ code: "P2025" });
  });

  it("allows optional unique fields across tenants and multiple null values", async () => {
    await runWithTenant(TENANT_A, () => prisma.employee.createMany({
      data: [{ name: "Null One", nfcUid: null }, { name: "Null Two", nfcUid: null }],
    }));
    await runWithTenant(TENANT_A, () => prisma.employee.create({ data: { name: "NFC A", nfcUid: "ABC123" } }));
    await runWithTenant(TENANT_B, () => prisma.employee.create({ data: { name: "NFC B", nfcUid: "ABC123" } }));

    expect(await getUnscopedPrisma().employee.count({ where: { tenantId: { in: [TENANT_A, TENANT_B] } } })).toBe(4);
  });

  it("tags realtime notifications with the active tenant", async () => {
    const { notificationsBus } = await import("./notifications-bus");
    const event = await runWithTenant(TENANT_A, () => notificationsBus.publish({
      employeeId: "employee-a",
      employeeName: "Mario",
      action: "ENTRY",
      time: "09:00",
      date: "2026-01-01",
    }));
    expect(event.tenantId).toBe(TENANT_A);
    expect(notificationsBus.recent().at(-1)?.tenantId).toBe(TENANT_A);
  });
});
