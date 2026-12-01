export function isValidAccentColor(value: string): boolean {
  return /^#[0-9a-fA-F]{6}$/.test(value);
}

function channel(value: number): number {
  const normalized = value / 255;
  return normalized <= 0.04045
    ? normalized / 12.92
    : ((normalized + 0.055) / 1.055) ** 2.4;
}

function luminance(hex: string): number {
  const red = channel(Number.parseInt(hex.slice(1, 3), 16));
  const green = channel(Number.parseInt(hex.slice(3, 5), 16));
  const blue = channel(Number.parseInt(hex.slice(5, 7), 16));
  return 0.2126 * red + 0.7152 * green + 0.0722 * blue;
}

function contrast(first: number, second: number): number {
  return (Math.max(first, second) + 0.05) / (Math.min(first, second) + 0.05);
}

function darken(hex: string, factor: number): string {
  const channels = [1, 3, 5].map((offset) => Math.round(Number.parseInt(hex.slice(offset, offset + 2), 16) * factor));
  return `#${channels.map((value) => value.toString(16).padStart(2, "0")).join("")}`;
}

export function accentThemeVariables(accentColor: string | null): Record<string, string> {
  if (!accentColor || !isValidAccentColor(accentColor)) return {};
  const accentLuminance = luminance(accentColor);
  const whiteLuminance = 1;
  const inkLuminance = luminance("#191c1d");
  const onAccent = contrast(accentLuminance, whiteLuminance) >= contrast(accentLuminance, inkLuminance)
    ? "#ffffff"
    : "#191c1d";

  return {
    "--color-primary": accentColor,
    "--color-primary-container": darken(accentColor, 0.82),
    "--color-on-primary": onAccent,
    "--color-on-primary-container": onAccent,
    "--color-accent": accentColor,
    "--color-focus": accentColor,
  };
}
