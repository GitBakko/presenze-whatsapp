import { randomUUID } from "node:crypto";
import { mkdir, rm, writeFile } from "node:fs/promises";
import { join } from "node:path";

export type TenantAssetKind = "logo" | "logoDark" | "favicon" | "loginBackground";
type ImageFormat = "png" | "jpg" | "webp" | "ico";

const limits: Record<TenantAssetKind, number> = {
  logo: 2 * 1024 * 1024,
  logoDark: 2 * 1024 * 1024,
  favicon: 512 * 1024,
  loginBackground: 4 * 1024 * 1024,
};

function startsWith(bytes: Uint8Array, signature: number[], offset = 0): boolean {
  return signature.every((value, index) => bytes[offset + index] === value);
}

function detectFormat(bytes: Uint8Array): ImageFormat | null {
  if (startsWith(bytes, [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) return "png";
  if (startsWith(bytes, [0xff, 0xd8, 0xff])) return "jpg";
  if (startsWith(bytes, [0x52, 0x49, 0x46, 0x46]) && startsWith(bytes, [0x57, 0x45, 0x42, 0x50], 8)) return "webp";
  if (startsWith(bytes, [0x00, 0x00, 0x01, 0x00])) return "ico";
  return null;
}

export async function saveTenantAsset(tenantId: string, kind: TenantAssetKind, file: File | null): Promise<string | null> {
  if (!file || file.size === 0) return null;
  if (file.size > limits[kind]) throw new Error(`File ${kind} troppo grande`);

  const bytes = new Uint8Array(await file.arrayBuffer());
  const format = detectFormat(bytes);
  if (!format || (kind === "favicon" && !["png", "ico"].includes(format)) || (kind !== "favicon" && format === "ico")) {
    throw new Error(kind === "favicon" ? "Formato favicon non valido: usa PNG o ICO" : `Formato ${kind} non valido: usa PNG, JPEG o WebP`);
  }

  const directory = join(process.cwd(), "public", "uploads", "tenant-branding", tenantId);
  const filename = `${kind === "logoDark" ? "logo-dark" : kind === "loginBackground" ? "login-background" : kind}.${format}`;
  await mkdir(directory, { recursive: true });
  await writeFile(join(directory, filename), bytes);
  return `/uploads/tenant-branding/${tenantId}/${filename}?v=${randomUUID()}`;
}

export async function removeTenantAssets(tenantId: string): Promise<void> {
  await rm(join(process.cwd(), "public", "uploads", "tenant-branding", tenantId), { recursive: true, force: true });
}
