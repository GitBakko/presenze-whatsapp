import { z } from "zod";
import type { PayrollImportProfile as PayrollImportProfileRecord } from "@prisma/client";
import { prisma, getRequestTenantId } from "./db";
import { DEFAULT_TENANT_ID } from "./tenant-context";
import {
  BUILTIN_PAYROLL_PROFILE,
  BUILTIN_PAYROLL_PROFILE_ID,
  payrollProfileConfigSchema,
  type PayrollProfile,
} from "./payroll-profile";

const payrollProfileInputSchema = z.object({
  id: z.string().min(1).optional(),
  name: z.string().trim().min(1).max(100),
  config: payrollProfileConfigSchema,
  isDefault: z.boolean().optional().default(false),
}).strict();

function profileError(kind: string, message: string, issues?: unknown) {
  return Object.assign(new Error(message), { kind, issues });
}

function readConfig(value: string) {
  try {
    return payrollProfileConfigSchema.parse(JSON.parse(value));
  } catch {
    throw profileError("profile-invalid", "La configurazione del profilo salvato non è valida");
  }
}

function toProfile(row: PayrollImportProfileRecord): PayrollProfile {
  return {
    id: row.id,
    name: row.name,
    config: readConfig(row.config),
    isDefault: row.isDefault,
    builtIn: false,
  };
}

async function canUseBuiltinProfile() {
  return (await getRequestTenantId()) === DEFAULT_TENANT_ID;
}

export async function listPayrollProfiles(): Promise<PayrollProfile[]> {
  const rows = await prisma.payrollImportProfile.findMany({
    orderBy: [{ isDefault: "desc" }, { name: "asc" }],
  });
  if (rows.length > 0) return rows.map(toProfile);
  return (await canUseBuiltinProfile()) ? [BUILTIN_PAYROLL_PROFILE] : [];
}

export async function resolvePayrollProfile(profileId?: string): Promise<PayrollProfile> {
  if (profileId === BUILTIN_PAYROLL_PROFILE_ID && (await canUseBuiltinProfile())) return BUILTIN_PAYROLL_PROFILE;
  if (profileId) {
    const row = await prisma.payrollImportProfile.findFirst({ where: { id: profileId } });
    if (!row) throw profileError("profile-not-found", "Profilo di import non trovato nel tenant attivo");
    return toProfile(row);
  }
  const defaultRow = await prisma.payrollImportProfile.findFirst({ where: { isDefault: true } });
  if (defaultRow) return toProfile(defaultRow);
  if (await canUseBuiltinProfile()) return BUILTIN_PAYROLL_PROFILE;
  throw profileError("profile-required", "Crea un profilo di import per il tenant attivo prima di caricare il PDF");
}

export async function savePayrollProfile(input: unknown): Promise<PayrollProfile> {
  const parsed = payrollProfileInputSchema.safeParse(input);
  if (!parsed.success) {
    throw profileError("profile-validation", "Controlla i campi del profilo", parsed.error.flatten());
  }
  const data = parsed.data;
  if (data.id === BUILTIN_PAYROLL_PROFILE_ID) {
    throw profileError("profile-validation", "Il profilo standard deve essere duplicato prima della modifica");
  }

  const existing = data.id
    ? await prisma.payrollImportProfile.findFirst({ where: { id: data.id } })
    : null;
  if (data.id && !existing) throw profileError("profile-not-found", "Profilo di import non trovato nel tenant attivo");
  if (existing?.isDefault && !data.isDefault) {
    throw profileError("profile-default-required", "Imposta prima un altro profilo come predefinito");
  }

  const count = await prisma.payrollImportProfile.count();
  const makeDefault = data.isDefault || count === 0;
  try {
    const saved = await prisma.$transaction(async (tx) => {
      if (makeDefault) await tx.payrollImportProfile.updateMany({ data: { isDefault: false } });
      if (existing) {
        return tx.payrollImportProfile.update({
          where: { id: existing.id },
          data: { name: data.name, config: JSON.stringify(data.config), isDefault: makeDefault },
        });
      }
      return tx.payrollImportProfile.create({
        data: { name: data.name, config: JSON.stringify(data.config), isDefault: makeDefault },
      });
    });
    return toProfile(saved);
  } catch (error) {
    if (typeof error === "object" && error !== null && "code" in error && error.code === "P2002") {
      throw profileError("profile-duplicate", "Esiste già un profilo con questo nome nel tenant attivo");
    }
    throw error;
  }
}
