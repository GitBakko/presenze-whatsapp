import { NextRequest, NextResponse } from "next/server";
import { checkAuth } from "@/lib/auth-guard";
import { getAuditCenter, type AuditEntityType } from "@/lib/audit-center-service";

const ENTITY_TYPES = new Set(["ATTENDANCE", "LEAVE", "WORK_TIME", "PAYROLL"]);
const ACTIONS = new Set(["CREATE", "UPDATE", "DELETE", "APPROVE", "REJECT", "IMPORT"]);

export async function GET(request: NextRequest) {
  const denied = await checkAuth();
  if (denied) return denied;
  const params = new URL(request.url).searchParams;
  const entityType = params.get("entityType");
  const action = params.get("action");
  if ((entityType && !ENTITY_TYPES.has(entityType)) || (action && !ACTIONS.has(action))) {
    return NextResponse.json({ error: "Filtri audit non validi" }, { status: 400 });
  }

  try {
    const result = await getAuditCenter({
      from: params.get("from") ?? undefined,
      to: params.get("to") ?? undefined,
      operatorId: params.get("operatorId") ?? undefined,
      employeeId: params.get("employeeId") ?? undefined,
      action: action ?? undefined,
      entityType: (entityType ?? undefined) as AuditEntityType | undefined,
      limit: Math.min(Math.max(parseInt(params.get("limit") ?? "50", 10) || 50, 1), 100),
      offset: Math.min(Math.max(parseInt(params.get("offset") ?? "0", 10) || 0, 0), 10000),
    });
    return NextResponse.json(result);
  } catch (error) {
    if ((error as { kind?: string }).kind === "validation") {
      return NextResponse.json({ error: (error as Error).message }, { status: 400 });
    }
    console.error("[settings/audit] unexpected", error);
    return NextResponse.json({ error: "Errore durante il caricamento dell'audit" }, { status: 500 });
  }
}
