import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { PDFParse } from "pdf-parse";
import { DEFAULT_PAYROLL_PROFILE_CONFIG, type PayrollProfileConfig } from "./payroll-profile";

PDFParse.setWorker(pathToFileURL(join(process.cwd(), "node_modules", "pdfjs-dist", "legacy", "build", "pdf.worker.mjs")).href);

function parseNumber(raw: string, locale: PayrollProfileConfig["numberLocale"]): number {
  const t = raw.trim();
  if (!t) return 0;
  const negative = t.endsWith("-");
  const unsigned = (negative ? t.slice(0, -1) : t);
  const normalized = locale === "it-IT"
    ? unsigned.replace(/\./g, "").replace(",", ".")
    : unsigned.replace(/,/g, "");
  const n = parseFloat(normalized);
  if (!Number.isFinite(n)) return 0;
  return negative ? -n : n;
}

interface ParsedLine {
  cells: string[];
  code: string;
}

function parseLine(line: string, config: PayrollProfileConfig): ParsedLine | null {
  const cells = line.split(config.rowDelimiter).slice(1, -1).map((s) => s.trim());
  const lastValueColumn = config.valuesColumn + Math.max(...Object.values(config.valueIndexes));
  if (cells.length <= Math.max(config.codeColumn, lastValueColumn)) return null;
  const code = cells[config.codeColumn];
  if (!config.categoryOrder.includes(code)) return null;
  return { cells, code };
}

function readCategory(cells: string[], config: PayrollProfileConfig): PayrollCategoryValues {
  return {
    resAP: parseNumber(cells[config.valuesColumn + config.valueIndexes.resAP], config.numberLocale),
    maturato: parseNumber(cells[config.valuesColumn + config.valueIndexes.maturato], config.numberLocale),
    goduto: parseNumber(cells[config.valuesColumn + config.valueIndexes.goduto], config.numberLocale),
    residuo: parseNumber(cells[config.valuesColumn + config.valueIndexes.residuo], config.numberLocale),
  };
}

export interface PayrollCategoryValues {
  resAP: number;
  maturato: number;
  goduto: number;
  residuo: number;
}

export interface PayrollPdfRow {
  matricola: string;
  cognome: string;
  nome: string;
  fer: PayrollCategoryValues;
  fes: PayrollCategoryValues;
  per: PayrollCategoryValues;
  warnings: string[];
}

export interface PayrollPdfParseResult {
  year: number;
  month: number;
  sourceMonthLabel: string;
  ditta: string;
  rows: PayrollPdfRow[];
}

export class PayrollParseError extends Error {
  constructor(public kind: string, message: string, public hint?: string) {
    super(message);
    this.name = "PayrollParseError";
  }
}

const MONTH_MAPS = {
  "it-IT": {
    gennaio: 1, febbraio: 2, marzo: 3, aprile: 4, maggio: 5, giugno: 6,
    luglio: 7, agosto: 8, settembre: 9, ottobre: 10, novembre: 11, dicembre: 12,
  },
  "en-US": {
    january: 1, february: 2, march: 3, april: 4, may: 5, june: 6,
    july: 7, august: 8, september: 9, october: 10, november: 11, december: 12,
  },
} as const;

export function parsePayrollText(
  text: string,
  config: PayrollProfileConfig = DEFAULT_PAYROLL_PROFILE_CONFIG,
): PayrollPdfParseResult {
  const headerMatch = text.match(new RegExp(config.headerPattern, "i"));
  if (!headerMatch) {
    throw new PayrollParseError(
      "missing-header",
      "Impossibile determinare il periodo di riferimento dal PDF",
      "Verifica l'espressione intestazione nel profilo di import."
    );
  }
  const monthName = headerMatch[1]?.toLowerCase();
  const month = MONTH_MAPS[config.numberLocale][monthName as keyof typeof MONTH_MAPS[typeof config.numberLocale]];
  const year = parseInt(headerMatch[2], 10);
  if (!month || !Number.isFinite(year)) {
    throw new PayrollParseError("invalid-month", `Periodo non riconosciuto: ${headerMatch[1] ?? ""} ${headerMatch[2] ?? ""}`);
  }

  const sourceMonthLabel = `${headerMatch[1][0].toUpperCase()}${monthName.slice(1)} ${year}`;
  const dittaMatch = text.match(new RegExp(config.companyPattern, "i"));
  const ditta = dittaMatch?.[1]?.trim().toUpperCase() ?? "";
  if (ditta !== config.companyCode.toUpperCase()) {
    throw new PayrollParseError(
      "unsupported-company",
      `PDF di azienda non supportata: ${ditta || "(sconosciuta)"}`,
      `Il profilo selezionato richiede la ditta ${config.companyCode}.`
    );
  }

  const parsedLines = text.split(/\r?\n/)
    .map((line) => parseLine(line, config))
    .filter((line): line is ParsedLine => line !== null);
  const rows: PayrollPdfRow[] = [];
  for (let i = 0; i + 3 < parsedLines.length; i += 4) {
    const group = parsedLines.slice(i, i + 4);
    if (!config.categoryOrder.every((code, index) => group[index].code === code)) continue;
    const byCode = new Map(group.map((line) => [line.code, line]));
    const readField = (mapping: PayrollProfileConfig["employeeFields"]["matricola"]) =>
      byCode.get(mapping.category)?.cells[mapping.column]?.trim() ?? "";
    const matricola = readField(config.employeeFields.matricola);
    if (!/^\d+$/.test(matricola)) continue;

    const fer = readCategory(byCode.get(config.categories.vacation)!.cells, config);
    const fes = readCategory(byCode.get(config.categories.holiday)!.cells, config);
    const per = readCategory(byCode.get(config.categories.permission)!.cells, config);
    const warnings: string[] = [];
    for (const [code, values] of [[config.categories.vacation, fer], [config.categories.holiday, fes], [config.categories.permission, per]] as const) {
      const expected = values.resAP + values.maturato - values.goduto;
      if (Math.abs(expected - values.residuo) > 0.05) {
        warnings.push(`${code}: residuo nel PDF (${values.residuo}) non quadra con resAP+maturato-goduto (${expected.toFixed(2)})`);
      }
    }
    rows.push({
      matricola,
      cognome: readField(config.employeeFields.cognome),
      nome: readField(config.employeeFields.nome),
      fer,
      fes,
      per,
      warnings,
    });
  }

  return { year, month, sourceMonthLabel, ditta, rows };
}

export async function parsePayrollPdf(
  buffer: Buffer,
  config: PayrollProfileConfig = DEFAULT_PAYROLL_PROFILE_CONFIG,
): Promise<PayrollPdfParseResult> {
  const parser = new PDFParse({ data: buffer });
  let data;
  try {
    data = await parser.getText();
  } finally {
    await parser.destroy();
  }
  return parsePayrollText(data.text, config);
}
