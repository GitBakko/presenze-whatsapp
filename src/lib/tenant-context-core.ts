export const DEFAULT_TENANT_ID = "ePartner";

export function setTenantGlobal(_tenantId: string): void {
  // Il fallback globale non deve mai influenzare richieste o integrazioni.
}

export function getTenantId(): string {
  return DEFAULT_TENANT_ID;
}
