import { describe, expect, it } from "vitest";
import { presenzeFilename } from "./excel-presenze";

describe("presenzeFilename", () => {
  it("includes the tenant slug when provided", () => {
    expect(presenzeFilename(2026, 11, "nxt-link")).toBe("presenze_novembre_2026_nxt-link.xlsx");
  });

  it("keeps the legacy filename when tenant is not provided", () => {
    expect(presenzeFilename(2026, 11)).toBe("presenze_novembre_2026.xlsx");
  });
});
