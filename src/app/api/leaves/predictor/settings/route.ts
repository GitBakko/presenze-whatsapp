import { NextRequest, NextResponse } from "next/server";
import { checkAuth } from "@/lib/auth-guard";
import { isLeavePredictorTenantEnabled, setLeavePredictorTenantEnabled } from "@/lib/leaves/predictor-settings";

export async function GET() {
  const denied = await checkAuth();
  if (denied) return denied;
  return NextResponse.json({ enabled: await isLeavePredictorTenantEnabled() });
}

export async function PUT(request: NextRequest) {
  const denied = await checkAuth();
  if (denied) return denied;
  const body = await request.json().catch(() => null) as { enabled?: unknown } | null;
  if (typeof body?.enabled !== "boolean") {
    return NextResponse.json({ error: "Campo enabled booleano obbligatorio" }, { status: 400 });
  }
  await setLeavePredictorTenantEnabled(body.enabled);
  return NextResponse.json({ enabled: body.enabled });
}
