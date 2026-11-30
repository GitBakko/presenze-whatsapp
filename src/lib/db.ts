import { PrismaClient } from "@prisma/client";
import { getTenantId } from "./tenant-context";

const TENANT_MODELS = new Set([
  "Employee",
  "AttendanceRecord",
  "Anomaly",
  "ExcludedName",
  "EmployeeSchedule",
  "ImportLog",
  "LeaveRequest",
  "LeaveBalance",
  "LeavePredictorRun",
  "LeavePredictorExclusion",
  "ApiKey",
  "EmployeeApiKey",
  "UnrecognizedNfc",
  "UnrecognizedTelegramChat",
  "UnrecognizedEmail",
  "EmailIngestLog",
  "PayrollImport",
  "AppSetting",
  "LeaveRequestEdit",
  "AttendanceRecordEdit",
  "WorkTimeAdjustment",
  "WorkTimeAdjustmentAudit",
  "TenantMembership",
]);

const globalForPrisma = globalThis as unknown as { prisma: PrismaClient | undefined };

function basePrisma(): PrismaClient {
  const client = globalForPrisma.prisma ?? new PrismaClient();
  globalForPrisma.prisma = client;
  return client;
}

function withTenantData(data: unknown, tenantId: string): unknown {
  if (Array.isArray(data)) return data.map((item) => withTenantData(item, tenantId));
  if (data && typeof data === "object") return { ...data, tenantId };
  return data;
}

export function getUnscopedPrisma(): PrismaClient {
  return basePrisma();
}

function tenantPrisma() {
  const tenantId = getTenantId();
  return basePrisma().$extends({
    query: {
      $allModels: {
        async $allOperations({ model, operation, args, query }) {
          if (!model || !TENANT_MODELS.has(model)) return query(args);

          const input = args as { where?: Record<string, unknown>; data?: unknown; create?: unknown };
          const scopedArgs = { ...input };
          if (operation !== "create" && operation !== "createMany") {
            scopedArgs.where = { ...input.where, tenantId };
          }

          if (operation === "create" || operation === "createMany") {
            scopedArgs.data = withTenantData(input.data, tenantId);
          } else if (operation === "upsert") {
            scopedArgs.create = withTenantData(input.create, tenantId);
          }

          return query(scopedArgs as typeof args);
        },
      },
    },
  });
}

export const prisma = new Proxy({} as PrismaClient, {
  get(_target, property) {
    const client = tenantPrisma();
    const value = Reflect.get(client, property);
    return typeof value === "function" ? value.bind(client) : value;
  },
});

export { runWithTenant, getTenantId } from "./tenant-context";
