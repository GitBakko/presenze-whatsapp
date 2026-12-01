import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { checkAuth, checkAuthAny, isAuthUser } from "@/lib/auth-guard";
import { deleteWorkTimeAdjustment, updateWorkTimeAdjustment, WorkTimeAdjustmentError } from "@/lib/work-time-adjustments-service";
import { isValidDateString } from "@/lib/work-time-adjustments";

const updateSchema = z.object({
  startDate: z.string().refine(isValidDateString),
  endDate: z.string().refine(isValidDateString),
  reductionPercent: z.number().min(1).max(100),
  notes: z.string().max(2000).nullable().optional(),
  version: z.number().int().min(1),
  reason: z.string().max(2000).nullable().optional(),
}).strict();

const deleteSchema = z.object({
  version: z.number().int().min(1),
  reason: z.string().max(2000).nullable().optional(),
}).strict();

export async function PUT(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const denied = await checkAuth();
  if (denied) return denied;
  const user = await checkAuthAny();
  if (!isAuthUser(user)) return user;
  const { id } = await params;
  const parsed = updateSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Dati del periodo non validi" }, { status: 400 });

  try {
    const { version, reason, ...input } = parsed.data;
    const adjustment = await updateWorkTimeAdjustment(id, input, version, user.id, reason);
    return NextResponse.json(adjustment);
  } catch (error) {
    if (error instanceof WorkTimeAdjustmentError) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    throw error;
  }
}


export async function DELETE(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const denied = await checkAuth();
  if (denied) return denied;
  const user = await checkAuthAny();
  if (!isAuthUser(user)) return user;
  const { id } = await params;
  const parsed = deleteSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Dati di annullamento non validi" }, { status: 400 });

  try {
    const adjustment = await deleteWorkTimeAdjustment(id, parsed.data.version, user.id, parsed.data.reason);
    return NextResponse.json(adjustment);
  } catch (error) {
    if (error instanceof WorkTimeAdjustmentError) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    throw error;
  }
}
