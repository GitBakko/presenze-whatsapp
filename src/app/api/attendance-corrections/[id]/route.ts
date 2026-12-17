import { NextRequest, NextResponse } from "next/server";
import { checkAuthAny, isAuthUser } from "@/lib/auth-guard";
import { reviewAttendanceCorrection } from "@/lib/attendance-correction-service";

export async function PUT(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const result = await checkAuthAny();
  if (!isAuthUser(result)) return result;
  if (result.role !== "ADMIN") return NextResponse.json({ error: "Accesso riservato agli amministratori" }, { status: 403 });
  const { id } = await params;

  try {
    const body = await request.json();
    return NextResponse.json(await reviewAttendanceCorrection(id, result.id, body));
  } catch (error) {
    const err = error as Error & { kind?: string };
    if (err.kind === "validation") return NextResponse.json({ error: err.message }, { status: 400 });
    if (err.kind === "not-found") return NextResponse.json({ error: err.message }, { status: 404 });
    if (err.kind === "conflict" || err.kind === "stale") return NextResponse.json({ error: err.message }, { status: 409 });
    if (error instanceof SyntaxError) return NextResponse.json({ error: "JSON non valido" }, { status: 400 });
    console.error("[attendance-corrections/PUT] unexpected", error);
    return NextResponse.json({ error: "Errore durante la revisione della richiesta" }, { status: 500 });
  }
}
