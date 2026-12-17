import { prisma, getRequestTenantId } from "../db";

const PREDICTOR_TENANT_KEY = "leavePredictorTenantEnabled";

export async function isLeavePredictorTenantEnabled(): Promise<boolean> {
  const setting = await prisma.appSetting.findFirst({ where: { key: PREDICTOR_TENANT_KEY } });
  return setting?.value !== "false";
}

export async function setLeavePredictorTenantEnabled(enabled: boolean): Promise<void> {
  const tenantId = await getRequestTenantId();
  await prisma.appSetting.upsert({
    where: { tenantId_key: { tenantId, key: PREDICTOR_TENANT_KEY } },
    create: { key: PREDICTOR_TENANT_KEY, value: String(enabled) },
    update: { value: String(enabled) },
  });
}
