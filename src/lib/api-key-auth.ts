import { NextRequest } from "next/server";
import { createHash } from "crypto";
import { getUnscopedPrisma } from "@/lib/db";

/**
 * Valida l'header `Authorization: Bearer <key>` confrontando l'hash SHA-256
 * della chiave con `ApiKey.keyHash` nel database. Restituisce il tenant
 * associato alla chiave, oppure null se non valida.
 *
 * Pattern usato da `/api/external/leaves` e `/api/kiosk/punch`.
 */
export async function validateApiKey(request: NextRequest): Promise<string | null> {
  const authHeader = request.headers.get("authorization");
  if (!authHeader?.startsWith("Bearer ")) return null;

  const token = authHeader.slice(7);
  const hash = createHash("sha256").update(token).digest("hex");

  const key = await getUnscopedPrisma().apiKey.findFirst({ where: { keyHash: hash } });
  return key?.active ? key.tenantId : null;
}
