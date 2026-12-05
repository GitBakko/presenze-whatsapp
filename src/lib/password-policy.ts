import { randomBytes } from "node:crypto";
import { z } from "zod";

export const passwordSchema = z.string().min(8).max(128);

export function generateTemporaryPassword(): string {
  return randomBytes(18).toString("base64url");
}
