import { z } from "zod";

const categoryCode = z.string().trim().min(1).max(20);
const columnIndex = z.number().int().min(0).max(50);
const fieldMapping = z.object({ category: categoryCode, column: columnIndex }).strict();

function regexSchema(max: number) {
  return z.string().trim().min(1).max(max).superRefine((value, ctx) => {
    try {
      new RegExp(value, "i");
    } catch {
      ctx.addIssue({ code: "custom", message: "Espressione regolare non valida" });
    }
  });
}

export const payrollProfileConfigSchema = z.object({
  companyCode: z.string().trim().min(1).max(50),
  companyPattern: regexSchema(300),
  headerPattern: regexSchema(300),
  rowDelimiter: z.string().min(1).max(8),
  numberLocale: z.enum(["it-IT", "en-US"]),
  categoryOrder: z.tuple([categoryCode, categoryCode, categoryCode, categoryCode]),
  categories: z.object({
    vacation: categoryCode,
    holiday: categoryCode,
    permission: categoryCode,
    balance: categoryCode,
  }).strict(),
  codeColumn: columnIndex,
  valuesColumn: columnIndex,
  valueIndexes: z.object({
    resAP: columnIndex,
    maturato: columnIndex,
    goduto: columnIndex,
    residuo: columnIndex,
  }).strict(),
  employeeFields: z.object({
    matricola: fieldMapping,
    cognome: fieldMapping,
    nome: fieldMapping,
  }).strict(),
}).strict().superRefine((config, ctx) => {
  const categories = Object.values(config.categories);
  if (new Set(categories).size !== categories.length) {
    ctx.addIssue({ code: "custom", path: ["categories"], message: "I codici categoria devono essere diversi" });
  }
  const order = new Set(config.categoryOrder);
  if (order.size !== config.categoryOrder.length || categories.some((code) => !order.has(code))) {
    ctx.addIssue({ code: "custom", path: ["categoryOrder"], message: "L'ordine deve contenere tutte le categorie una sola volta" });
  }
  for (const [field, mapping] of Object.entries(config.employeeFields)) {
    if (!order.has(mapping.category)) {
      ctx.addIssue({ code: "custom", path: ["employeeFields", field, "category"], message: "Categoria non presente nell'ordine" });
    }
  }
});

export type PayrollProfileConfig = z.infer<typeof payrollProfileConfigSchema>;

export interface PayrollProfile {
  id: string;
  name: string;
  config: PayrollProfileConfig;
  isDefault: boolean;
  builtIn: boolean;
}

export const BUILTIN_PAYROLL_PROFILE_ID = "builtin-eparte";

export const DEFAULT_PAYROLL_PROFILE_CONFIG: PayrollProfileConfig = {
  companyCode: "EPARTE",
  companyPattern: String.raw`Ditta\s+([A-Z]+)`,
  headerPattern: String.raw`al mese di\s+(\w+)\s+(\d{4})`,
  rowDelimiter: "!",
  numberLocale: "it-IT",
  categoryOrder: ["FER", "FES", "PER", "B.O"],
  categories: { vacation: "FER", holiday: "FES", permission: "PER", balance: "B.O" },
  codeColumn: 2,
  valuesColumn: 3,
  valueIndexes: { resAP: 12, maturato: 13, goduto: 14, residuo: 15 },
  employeeFields: {
    matricola: { category: "FER", column: 0 },
    cognome: { category: "FES", column: 0 },
    nome: { category: "PER", column: 0 },
  },
};

export function createDefaultPayrollProfileConfig(): PayrollProfileConfig {
  return {
    ...DEFAULT_PAYROLL_PROFILE_CONFIG,
    categoryOrder: [...DEFAULT_PAYROLL_PROFILE_CONFIG.categoryOrder],
    categories: { ...DEFAULT_PAYROLL_PROFILE_CONFIG.categories },
    valueIndexes: { ...DEFAULT_PAYROLL_PROFILE_CONFIG.valueIndexes },
    employeeFields: {
      matricola: { ...DEFAULT_PAYROLL_PROFILE_CONFIG.employeeFields.matricola },
      cognome: { ...DEFAULT_PAYROLL_PROFILE_CONFIG.employeeFields.cognome },
      nome: { ...DEFAULT_PAYROLL_PROFILE_CONFIG.employeeFields.nome },
    },
  };
}

export const BUILTIN_PAYROLL_PROFILE: PayrollProfile = {
  id: BUILTIN_PAYROLL_PROFILE_ID,
  name: "Standard EPARTE",
  config: DEFAULT_PAYROLL_PROFILE_CONFIG,
  isDefault: true,
  builtIn: true,
};
