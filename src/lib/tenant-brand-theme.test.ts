import { describe, expect, it } from "vitest";
import { accentThemeVariables, isValidAccentColor } from "./tenant-brand-theme";

describe("tenant brand theme", () => {
  it("accepts only six-digit hexadecimal colors", () => {
    expect(isValidAccentColor("#004253")).toBe(true);
    expect(isValidAccentColor("#Ab12Ff")).toBe(true);
    expect(isValidAccentColor("004253")).toBe(false);
    expect(isValidAccentColor("#fff")).toBe(false);
    expect(isValidAccentColor("red")).toBe(false);
  });

  it("overrides only brand tokens and chooses a readable foreground", () => {
    const dark = accentThemeVariables("#004253");
    expect(dark["--color-primary"]).toBe("#004253");
    expect(dark["--color-on-primary"]).toBe("#ffffff");
    expect(dark["--color-primary-container"]).not.toBe("#004253");

    const light = accentThemeVariables("#ffff00");
    expect(light["--color-on-primary"]).toBe("#191c1d");
  });

  it("keeps the default theme for missing or invalid colors", () => {
    expect(accentThemeVariables(null)).toEqual({});
    expect(accentThemeVariables("not-a-color")).toEqual({});
  });
});
