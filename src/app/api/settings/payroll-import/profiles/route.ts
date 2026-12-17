import { NextRequest, NextResponse } from "next/server";
import { checkAuth } from "@/lib/auth-guard";
import { listPayrollProfiles, savePayrollProfile } from "@/lib/payroll-profile-service";

export async function GET() {
  const denied = await checkAuth();
  if (denied) return denied;
  return NextResponse.json(await listPayrollProfiles());
}

async function save(request: NextRequest, status: number) {
  const denied = await checkAuth();
  if (denied) return denied;

  try {
    const body = await request.json();
    const profile = await savePayrollProfile(body);
    return NextResponse.json(profile, { status });
  } catch (error) {
    const err = error as Error & { kind?: string; issues?: unknown };
    if (err.kind === "profile-validation") {
      return NextResponse.json({ error: err.message, issues: err.issues }, { status: 400 });
    }
    if (err.kind === "profile-not-found") {
      return NextResponse.json({ error: err.message }, { status: 404 });
    }
    if (err.kind === "profile-duplicate") {
      return NextResponse.json({ error: err.message }, { status: 409 });
    }
    if (err.kind === "profile-default-required") {
      return NextResponse.json({ error: err.message }, { status: 400 });
    }
    if (error instanceof SyntaxError) {
      return NextResponse.json({ error: "JSON non valido" }, { status: 400 });
    }
    console.error("[payroll-import/profiles] unexpected", error);
    return NextResponse.json({ error: "Errore durante il salvataggio del profilo" }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  return save(request, 201);
}

export async function PUT(request: NextRequest) {
  return save(request, 200);
}
