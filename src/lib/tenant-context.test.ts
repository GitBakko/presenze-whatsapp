import { describe, expect, it } from "vitest";
import { DEFAULT_TENANT_ID, getTenantId, runWithTenant } from "./tenant-context";
import { getTenantId as getGlobalTenantId } from "./tenant-context-core";

describe("tenant context", () => {
  it("uses ePartner as a safe default and preserves nested contexts", () => {
    expect(getTenantId()).toBe(DEFAULT_TENANT_ID);
    runWithTenant("tenant-a", () => {
      expect(getTenantId()).toBe("tenant-a");
      runWithTenant("tenant-b", () => {
        expect(getTenantId()).toBe("tenant-b");
      });
      expect(getTenantId()).toBe("tenant-a");
      expect(getGlobalTenantId()).toBe(DEFAULT_TENANT_ID);
    });
    expect(getTenantId()).toBe(DEFAULT_TENANT_ID);
    expect(getGlobalTenantId()).toBe(DEFAULT_TENANT_ID);
  });
});
