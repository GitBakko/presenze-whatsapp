import { describe, it, expect } from "vitest";
import { readFileSync } from "fs";
import { join } from "path";
import { parsePayrollPdf, parsePayrollText } from "./payroll-pdf-parser";
import { createDefaultPayrollProfileConfig, payrollProfileConfigSchema } from "./payroll-profile";

const FIXTURE = readFileSync(
  join(process.cwd(), "prisma/fixtures/tabulato-marzo-2026.pdf")
);

describe("parsePayrollPdf — header", () => {
  it("extracts year, month and source label from header", async () => {
    const result = await parsePayrollPdf(FIXTURE);
    expect(result.year).toBe(2026);
    expect(result.month).toBe(3);
    expect(result.sourceMonthLabel).toBe("Marzo 2026");
    expect(result.ditta).toBe("EPARTE");
  });
});

describe("parsePayrollPdf — rows", () => {
  it("extracts all 9 employees", async () => {
    const result = await parsePayrollPdf(FIXTURE);
    expect(result.rows).toHaveLength(9);
  });

  it("parses Brunelli (matricola 5) — FER values", async () => {
    const result = await parsePayrollPdf(FIXTURE);
    const r = result.rows.find((x) => x.matricola === "5");
    expect(r).toBeDefined();
    expect(r!.cognome).toBe("BRUNELLI");
    expect(r!.nome).toBe("STEFANO");
    expect(r!.fer.resAP).toBeCloseTo(24.65, 2);
    expect(r!.fer.maturato).toBeCloseTo(5.50, 2);
    expect(r!.fer.goduto).toBeCloseTo(0.00, 2);
    expect(r!.fer.residuo).toBeCloseTo(30.15, 2);
  });

  it("parses Brunelli (matricola 5) — FES and PER values", async () => {
    const result = await parsePayrollPdf(FIXTURE);
    const r = result.rows.find((x) => x.matricola === "5")!;
    expect(r.fes.residuo).toBeCloseTo(8.00, 2);
    expect(r.per.resAP).toBeCloseTo(7.01, 2);
    expect(r.per.residuo).toBeCloseTo(21.01, 2);
  });

  it("preserves negative resAP for Costieri (matricola 26)", async () => {
    const result = await parsePayrollPdf(FIXTURE);
    const r = result.rows.find((x) => x.matricola === "26")!;
    expect(r.cognome).toBe("COSTIERI");
    expect(r.fer.resAP).toBeCloseTo(-0.19, 2);
    expect(r.fer.residuo).toBeCloseTo(2.31, 2);
  });

  it("parses Cojocaru (matricola 28) — sparse cells", async () => {
    const result = await parsePayrollPdf(FIXTURE);
    const r = result.rows.find((x) => x.matricola === "28")!;
    expect(r.cognome).toBe("COJOCARU");
    expect(r.fes.resAP).toBeCloseTo(78.00, 2);
    expect(r.per.resAP).toBeCloseTo(58.00, 2);
    expect(r.per.residuo).toBeCloseTo(72.00, 2);
  });

  it("parses Mengana (matricola 24) — part-time accruals", async () => {
    const result = await parsePayrollPdf(FIXTURE);
    const r = result.rows.find((x) => x.matricola === "24")!;
    expect(r.cognome).toBe("MENGANA");
    expect(r.per.maturato).toBeCloseTo(8.40, 2);
  });

  it("does not include the TOTALI summary row", async () => {
    const result = await parsePayrollPdf(FIXTURE);
    expect(result.rows.find((r) => r.cognome === "TOTALI")).toBeUndefined();
    expect(result.rows.every((r) => /^\d+$/.test(r.matricola))).toBe(true);
  });
});

describe("parsePayrollPdf — errors", () => {
  it("throws on a non-PDF buffer", async () => {
    const fakeBuf = Buffer.from("this is not a pdf");
    await expect(parsePayrollPdf(fakeBuf)).rejects.toThrow();
  });
});

describe("payroll profiles", () => {
  it("parses a custom company, header and number locale", () => {
    const config = {
      ...createDefaultPayrollProfileConfig(),
      companyCode: "ACME",
      companyPattern: String.raw`Company\s+([A-Z]+)`,
      headerPattern: String.raw`Periodo\s+(\w+)\s+(\d{4})`,
      numberLocale: "en-US" as const,
    };
    const row = (first: string, code: string) => {
      const values = Array(16).fill("0");
      values[12] = "1.5";
      values[13] = "2.25";
      values[14] = "0.5";
      values[15] = "3.25";
      return `!${[first, "detail", code, ...values].join("!")}!`;
    };
    const result = parsePayrollText([
      "Periodo March 2026",
      "Company ACME",
      row("42", "FER"),
      row("ROSSI", "FES"),
      row("MARIO", "PER"),
      row("42", "B.O"),
    ].join("\n"), config);

    expect(result.ditta).toBe("ACME");
    expect(result.sourceMonthLabel).toBe("March 2026");
    expect(result.rows).toHaveLength(1);
    expect(result.rows[0]).toMatchObject({ matricola: "42", cognome: "ROSSI", nome: "MARIO" });
    expect(result.rows[0].fer).toEqual({ resAP: 1.5, maturato: 2.25, goduto: 0.5, residuo: 3.25 });
  });

  it("rejects invalid regex and category mappings before saving", () => {
    const invalidRegex = { ...createDefaultPayrollProfileConfig(), headerPattern: "[" };
    expect(payrollProfileConfigSchema.safeParse(invalidRegex).success).toBe(false);

    const invalidCategories = createDefaultPayrollProfileConfig();
    invalidCategories.categories.permission = "FER";
    expect(payrollProfileConfigSchema.safeParse(invalidCategories).success).toBe(false);
  });
});
