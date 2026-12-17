import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { getUnscopedPrisma, prisma, runWithTenant } from "./db";

const TENANT_A = "tenant-a";
const TENANT_B = "tenant-b";

async function cleanup() {
  const db = getUnscopedPrisma();
  await db.workTimeAdjustmentAudit.deleteMany({ where: { tenantId: { in: [TENANT_A, TENANT_B] } } });
  await db.workTimeAdjustment.deleteMany({ where: { tenantId: { in: [TENANT_A, TENANT_B] } } });
  await db.tenantMembership.deleteMany({ where: { tenantId: { in: [TENANT_A, TENANT_B] } } });
  await db.employee.deleteMany({ where: { tenantId: { in: [TENANT_A, TENANT_B] } } });
  await db.apiKey.deleteMany({ where: { tenantId: { in: [TENANT_A, TENANT_B] } } });
  await db.payrollImportProfile.deleteMany({ where: { tenantId: { in: [TENANT_A, TENANT_B] } } });
  await db.appSetting.deleteMany({ where: { tenantId: { in: [TENANT_A, TENANT_B] } } });
  await db.unrecognizedNfc.deleteMany({ where: { tenantId: { in: [TENANT_A, TENANT_B] } } });
  await db.unrecognizedTelegramChat.deleteMany({ where: { tenantId: { in: [TENANT_A, TENANT_B] } } });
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
    await runWithTenant(TENANT_A, async () => await prisma.employee.create({ data: { name: "Mario" } }));
    await runWithTenant(TENANT_B, async () => await prisma.employee.create({ data: { name: "Mario" } }));

    const a = await runWithTenant(TENANT_A, async () => await prisma.employee.findMany());
    const b = await runWithTenant(TENANT_B, async () => await prisma.employee.findMany());
    expect(a).toHaveLength(1);
    expect(b).toHaveLength(1);
    expect(a[0].tenantId).toBe(TENANT_A);
    expect(b[0].tenantId).toBe(TENANT_B);
    expect(await getUnscopedPrisma().employee.count({ where: { tenantId: { in: [TENANT_A, TENANT_B] } } })).toBe(2);
  });

  it("does not update or delete another tenant's records", async () => {
    const other = await runWithTenant(TENANT_B, async () => await prisma.employee.create({ data: { name: "Luigi" } }));
    const updated = await runWithTenant(TENANT_A, async () => await
      prisma.employee.updateMany({ where: { id: other.id }, data: { displayName: "wrong" } }),
    );
    expect(updated.count).toBe(0);
    await expect(runWithTenant(TENANT_A, async () => await prisma.employee.delete({ where: { id: other.id } }))).rejects.toMatchObject({ code: "P2025" });
  });

  it("keeps the leave predictor switch isolated per tenant", async () => {
    const { isLeavePredictorTenantEnabled, setLeavePredictorTenantEnabled } = await import("./leaves/predictor-settings");
    await runWithTenant(TENANT_A, async () => await setLeavePredictorTenantEnabled(false));
    expect(await runWithTenant(TENANT_A, async () => await isLeavePredictorTenantEnabled())).toBe(false);
    expect(await runWithTenant(TENANT_B, async () => await isLeavePredictorTenantEnabled())).toBe(true);
  });

  it("offers the built-in EPARTE profile only in its own tenant", async () => {
    const { listPayrollProfiles, resolvePayrollProfile } = await import("./payroll-profile-service");
    expect(await runWithTenant(TENANT_B, () => listPayrollProfiles())).toEqual([]);
    await expect(runWithTenant(TENANT_B, () => resolvePayrollProfile())).rejects.toMatchObject({ kind: "profile-required" });
    const ePartnerProfiles = await runWithTenant("ePartner", () => listPayrollProfiles());
    expect(ePartnerProfiles).toHaveLength(1);
    expect(ePartnerProfiles[0].config.companyCode).toBe("EPARTE");
  });

  it("isolates payroll import profiles and their defaults", async () => {
    const { createDefaultPayrollProfileConfig } = await import("./payroll-profile");
    const { savePayrollProfile, resolvePayrollProfile } = await import("./payroll-profile-service");
    const configA = { ...createDefaultPayrollProfileConfig(), companyCode: "TENANT-A" };
    const configB = { ...createDefaultPayrollProfileConfig(), companyCode: "TENANT-B" };
    await runWithTenant(TENANT_A, () => savePayrollProfile({ name: "Shared", config: configA, isDefault: true }));
    const profileB = await runWithTenant(TENANT_B, () => savePayrollProfile({ name: "Shared", config: configB, isDefault: true }));

    const profileA = await runWithTenant(TENANT_A, () => resolvePayrollProfile());
    expect(profileA.config.companyCode).toBe("TENANT-A");
    expect(profileA.id).not.toBe(profileB.id);
    await expect(runWithTenant(TENANT_A, async () =>
      prisma.payrollImportProfile.update({ where: { id: profileB.id }, data: { name: "wrong" } }),
    )).rejects.toMatchObject({ code: "P2025" });
  });

  it.each(["nfcUid", "telegramChatId", "email", "payrollId"] as const)(
    "enforces tenant-scoped filtered uniqueness for %s",
    async (field) => {
      await runWithTenant(TENANT_A, async () => await prisma.employee.createMany({
        data: [{ name: "Null One", [field]: null }, { name: "Null Two", [field]: null }],
      }));
      await runWithTenant(TENANT_A, async () => await prisma.employee.create({ data: { name: "Value A", [field]: "shared-value" } }));
      await runWithTenant(TENANT_B, async () => await prisma.employee.create({ data: { name: "Value B", [field]: "shared-value" } }));

      await expect(runWithTenant(TENANT_A, async () => await prisma.employee.create({
        data: { name: "Duplicate A", [field]: "shared-value" },
      }))).rejects.toMatchObject({ code: "P2002" });
      expect(await getUnscopedPrisma().employee.count({ where: { tenantId: { in: [TENANT_A, TENANT_B] } } })).toBe(4);
    },
  );

  it("isolates work-time adjustments and preserves optimistic audit history", async () => {
    const { createWorkTimeAdjustment, updateWorkTimeAdjustment, deleteWorkTimeAdjustment } = await import("./work-time-adjustments-service");
    const employeeA = await runWithTenant(TENANT_A, async () => await prisma.employee.create({ data: { name: "Cassa A" } }));
    const employeeB = await runWithTenant(TENANT_B, async () => await prisma.employee.create({ data: { name: "Cassa B" } }));
    const input = { startDate: "2026-06-01", endDate: "2026-06-30", reductionPercent: 50, notes: "Test" };

    const created = await runWithTenant(TENANT_A, () => createWorkTimeAdjustment(employeeA.id, input, "root-test"));
    expect(created.tenantId).toBe(TENANT_A);
    await runWithTenant(TENANT_B, () => createWorkTimeAdjustment(employeeB.id, { ...input, reductionPercent: 25 }, "root-test"));
    await expect(runWithTenant(TENANT_A, () => createWorkTimeAdjustment(employeeA.id, input, "root-test")))
      .rejects.toMatchObject({ status: 409 });
    await expect(runWithTenant(TENANT_B, () => updateWorkTimeAdjustment(created.id, input, 1, "root-test")))
      .rejects.toMatchObject({ status: 404 });

    const updated = await runWithTenant(TENANT_A, () =>
      updateWorkTimeAdjustment(created.id, { ...input, reductionPercent: 75 }, 1, "root-test", "Rettifica"),
    );
    expect(updated?.version).toBe(2);
    await expect(runWithTenant(TENANT_A, () => updateWorkTimeAdjustment(created.id, input, 1, "root-test")))
      .rejects.toMatchObject({ status: 409 });
    const audits = await runWithTenant(TENANT_A, async () => await prisma.workTimeAdjustmentAudit.findMany({
      where: { adjustmentId: created.id }, orderBy: { editedAt: "asc" },
    }));
    expect(audits).toHaveLength(2);
    expect(audits.map((audit) => audit.action)).toEqual(["CREATE", "UPDATE"]);

    const { getLeaveWorkTimeData } = await import("./leaves/work-time-snapshot-service");
    const snapshotA = await runWithTenant(TENANT_A, () => getLeaveWorkTimeData(employeeA.id, {
      type: "VACATION", startDate: "2026-06-08", endDate: "2026-06-08",
    }));
    const snapshotB = await runWithTenant(TENANT_B, () => getLeaveWorkTimeData(employeeB.id, {
      type: "VACATION", startDate: "2026-06-08", endDate: "2026-06-08",
    }));
    expect(snapshotA.consumption).toBe(0.25);
    expect(snapshotB.consumption).toBe(0.75);

    const deleted = await runWithTenant(TENANT_A, () => deleteWorkTimeAdjustment(created.id, 2, "root-test", "Periodo inserito per errore"));
    expect(deleted?.version).toBe(3);
    expect(deleted?.deletedById).toBe("root-test");
    expect(deleted?.deletionReason).toBe("Periodo inserito per errore");

    const auditsAfterDelete = await runWithTenant(TENANT_A, async () => await prisma.workTimeAdjustmentAudit.findMany({
      where: { adjustmentId: created.id }, orderBy: { editedAt: "asc" },
    }));
    expect(auditsAfterDelete.map((audit) => audit.action)).toEqual(["CREATE", "UPDATE", "DELETE"]);

    const snapshotAfterDelete = await runWithTenant(TENANT_A, () => getLeaveWorkTimeData(employeeA.id, {
      type: "VACATION", startDate: "2026-06-08", endDate: "2026-06-08",
    }));
    expect(snapshotAfterDelete.consumption).toBe(1);
    await expect(runWithTenant(TENANT_A, () => deleteWorkTimeAdjustment(created.id, 2, "root-test")))
      .rejects.toMatchObject({ status: 404 });
  });

  it("routes Telegram punches by employee tenant instead of the selected admin context", async () => {
    await getUnscopedPrisma().employee.deleteMany({ where: { telegramChatId: "123456" } });
    const employeeB = await runWithTenant(TENANT_B, async () => await prisma.employee.create({
      data: { name: "Telegram Tenant B", telegramChatId: "123456" },
    }));
    const { handleTelegramUpdate } = await import("./telegram-handlers");

    await runWithTenant(TENANT_A, () => handleTelegramUpdate({
      message: {
        message_id: 1,
        date: 1796140000,
        text: "/entrata",
        chat: { id: 123456, type: "private" },
      },
    } as never));

    const record = await getUnscopedPrisma().attendanceRecord.findFirst({
      where: { employeeId: employeeB.id },
      orderBy: { createdAt: "desc" },
    });
    expect(record?.tenantId).toBe(TENANT_B);
    expect(record?.source).toBe("TELEGRAM");
  });

  it("routes NFC punches by kiosk API key tenant instead of the selected admin context", async () => {
    const { createHash } = await import("node:crypto");
    const token = "tenant-b-kiosk-token";
    await getUnscopedPrisma().apiKey.create({
      data: { tenantId: TENANT_B, keyHash: createHash("sha256").update(token).digest("hex"), name: "Kiosk B" },
    });
    const employeeB = await runWithTenant(TENANT_B, async () => await prisma.employee.create({
      data: { name: "NFC Tenant B", nfcUid: "AAFF01" },
    }));
    const { POST } = await import("@/app/api/kiosk/punch/route");
    const request = new Request("http://localhost/api/kiosk/punch", {
      method: "POST",
      headers: { authorization: `Bearer ${token}`, "content-type": "application/json" },
      body: JSON.stringify({ uid: "AAFF01" }),
    });

    const response = await runWithTenant(TENANT_A, () => POST(request as never));
    expect(response.status).toBe(201);
    const record = await getUnscopedPrisma().attendanceRecord.findFirst({
      where: { employeeId: employeeB.id },
      orderBy: { createdAt: "desc" },
    });
    expect(record?.tenantId).toBe(TENANT_B);
    expect(record?.source).toBe("NFC");
  });

  it("applies employee attendance corrections with stale detection and linked audit", async () => {
    const { randomUUID } = await import("node:crypto");
    const { createAttendanceCorrection, reviewAttendanceCorrection } = await import("./attendance-correction-service");
    const requesterId = randomUUID();
    const reviewerId = randomUUID();
    const db = getUnscopedPrisma();
    let employeeId = "";
    let requestId = "";
    try {
      await db.user.createMany({ data: [
        { id: requesterId, email: `${requesterId}@example.local`, name: "Requester", passwordHash: "test", active: true },
        { id: reviewerId, email: `${reviewerId}@example.local`, name: "Reviewer", passwordHash: "test", active: true, role: "ADMIN" },
      ] });
      const employee = await db.employee.create({ data: { tenantId: TENANT_A, name: "Correction Employee" } });
      employeeId = employee.id;
      const records = await runWithTenant(TENANT_A, () => Promise.all([
        prisma.attendanceRecord.create({ data: { employeeId, date: "2026-06-01", type: "ENTRY", declaredTime: "09:00", messageTime: "09:00", rawMessage: "test" } }),
        prisma.attendanceRecord.create({ data: { employeeId, date: "2026-06-01", type: "EXIT", declaredTime: "18:00", messageTime: "18:00", rawMessage: "test" } }),
      ]));
      expect(records.map((record) => record.tenantId)).toEqual([TENANT_A, TENANT_A]);
      const request = await runWithTenant(TENANT_A, () => createAttendanceCorrection(requesterId, employeeId, {
        date: "2026-06-01",
        reason: "Orario ingresso errato",
        proposedRecords: [
          { id: records[0].id, type: "ENTRY", declaredTime: "08:30" },
          { id: records[1].id, type: "EXIT", declaredTime: "18:00" },
        ],
      }));
      requestId = request.id;

      await runWithTenant(TENANT_A, async () => await prisma.attendanceRecord.update({ where: { id: records[1].id }, data: { declaredTime: "17:30" } }));
      await expect(runWithTenant(TENANT_A, () => reviewAttendanceCorrection(requestId, reviewerId, { decision: "APPROVED" })))
        .rejects.toMatchObject({ kind: "stale" });
      await runWithTenant(TENANT_A, async () => await prisma.attendanceRecord.update({ where: { id: records[1].id }, data: { declaredTime: "18:00" } }));
      const approved = await runWithTenant(TENANT_A, () => reviewAttendanceCorrection(requestId, reviewerId, { decision: "APPROVED" }));
      expect(approved.status).toBe("APPROVED");

      const finalEntry = await runWithTenant(TENANT_A, async () => await prisma.attendanceRecord.findUnique({ where: { id: records[0].id } }));
      expect(finalEntry?.declaredTime).toBe("08:30");
      const audits = await runWithTenant(TENANT_A, async () => await prisma.attendanceRecordEdit.findMany({ where: { correctionRequestId: requestId } }));
      expect(audits).toHaveLength(1);
      expect(audits[0]).toMatchObject({ source: "EMPLOYEE_REQUEST", editedById: reviewerId, action: "UPDATE" });

      const { getAuditCenter } = await import("./audit-center-service");
      const center = await runWithTenant(TENANT_A, async () => await getAuditCenter({
        employeeId, action: "UPDATE", entityType: "ATTENDANCE", limit: 50, offset: 0,
      }));
      expect(center.items).toHaveLength(1);
      expect(center.items[0]).toMatchObject({
        id: `attendance-${audits[0].id}`, operatorId: reviewerId, employeeId,
        reason: "Orario ingresso errato", entityType: "ATTENDANCE",
      });
      const otherTenant = await runWithTenant(TENANT_B, async () => await getAuditCenter({
        employeeId, entityType: "ATTENDANCE", limit: 50, offset: 0,
      }));
      expect(otherTenant.items).toEqual([]);
    } finally {
      if (requestId) await db.attendanceRecordEdit.deleteMany({ where: { correctionRequestId: requestId } });
      await db.attendanceCorrectionRequest.deleteMany({ where: { id: requestId } });
      if (employeeId) await db.employee.deleteMany({ where: { id: employeeId } });
      await db.user.deleteMany({ where: { id: { in: [requesterId, reviewerId] } } });
    }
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
