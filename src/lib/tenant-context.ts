import { AsyncLocalStorage } from "node:async_hooks";
import { getTenantId as getGlobalTenantId, setTenantGlobal } from "./tenant-context-core";

export { DEFAULT_TENANT_ID } from "./tenant-context-core";

const tenantStorage = new AsyncLocalStorage<string>();

export function runWithTenant<T>(tenantId: string, callback: () => T): T {
  const previous = getGlobalTenantId();
  setTenantGlobal(tenantId);
  try {
    return tenantStorage.run(tenantId, callback);
  } finally {
    setTenantGlobal(previous);
  }
}

export function enterTenantContext(tenantId: string): void {
  setTenantGlobal(tenantId);
  tenantStorage.enterWith(tenantId);
}

export function getTenantId(): string {
  return tenantStorage.getStore() ?? getGlobalTenantId();
}
