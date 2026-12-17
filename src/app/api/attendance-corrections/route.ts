import { NextRequest, NextResponse } from "next/server";
import { checkAuthAny, isAuthUser, resolveEmployeeId } from "@/lib/auth-guard";
import { createAttendanceCorrection, listAttendanceCorrections } from "@/lib/attendance-correction-service";

export async function GET(request: NextRequest) {
  const result = await checkAuthAny();
  if (!isAuthUser(result)) return result;
  const { searchParams } = new URL(request.url);
  const status = searchParams.get("status");
  if (status && !["PENDING", "APPROVED", "REJECTED"].includes(status)) {
    return NextResponse.json({ error: "Stato non valido" }, { status: 400 });
  }

  let employeeId = searchParams.get("employeeId") ?? undefined;
  if (result.role !== "ADMIN") {
    employeeId = await resolveEmployeeId(result) ?? undefined;
    if (!employeeId) return NextResponse.json({ error: "Nessun dipendente associato all'utente" }, { status: 403 });
  }
  return NextResponse.json(await listAttendanceCorrections(employeeId, status ?? undefined));
}

export async function POST(request: NextRequest) {
  const result = await checkAuthAny();
  if (!isAuthUser(result)) return result;
  if (result.role === "ADMIN") {
    return NextResponse.json({ error: "La richiesta deve essere creata da un account dipendente" }, { status: 403 });
  }
  const employeeId = await resolveEmployeeId(result);
  if (!employeeId) return NextResponse.json({ error: "Nessun dipendente associato all'utente" }, { status: 403 });

  try {
    const body = await request.json();
    const created = await createAttendanceCorrection(result.id, employeeId, body);
    return NextResponse.json(created, { status: 201 });
  } catch (error) {
    const err = error as Error & { kind?: string };
    if (err.kind === "validation") return NextResponse.json({ error: err.message }, { status: 400 });
    if (err.kind === "not-found") return NextResponse.json({ error: err.message }, { status: 404 });
    if (err.kind === "conflict") return NextResponse.json({ error: err.message }, { status: 409 });
    if (error instanceof SyntaxError) return NextResponse.json({ error: "JSON non valido" }, { status: 400 });
    console.error("[attendance-corrections/POST] unexpected", error);
    return NextResponse.json({ error: "Errore durante la creazione della richiesta" }, { status: 500 });
  }
}
