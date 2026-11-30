export const DEFAULT_TENANT_ID = "ePartner";

const globalTenant = globalThis as unknown as { __tenantId?: string };

export function setTenantGlobal(tenantId: string): void {
  globalTenant.__tenantId = tenantId;
}

export function getTenantId(): string {
  return globalTenant.__tenantId ?? DEFAULT_TENANT_ID;
}
