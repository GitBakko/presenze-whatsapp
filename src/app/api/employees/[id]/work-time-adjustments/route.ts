import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { checkAuth, checkAuthAny, isAuthUser } from "@/lib/auth-guard";
import { prisma } from "@/lib/db";
import { createWorkTimeAdjustment, WorkTimeAdjustmentError } from "@/lib/work-time-adjustments-service";
import { isValidDateString } from "@/lib/work-time-adjustments";

const createSchema = z.object({
  startDate: z.string().refine(isValidDateString),
  endDate: z.string().refine(isValidDateString),
  reductionPercent: z.number().min(1).max(100),
  notes: z.string().max(2000).nullable().optional(),
}).strict();

export async function GET(_request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const denied = await checkAuth();
  if (denied) return denied;
  const { id } = await params;
  const employee = await prisma.employee.findFirst({ where: { id }, select: { id: true } });
  if (!employee) return NextResponse.json({ error: "Dipendente non trovato" }, { status: 404 });

  const adjustments = await prisma.workTimeAdjustment.findMany({
    where: { employeeId: id },
    include: { audits: { orderBy: { editedAt: "desc" } } },
    orderBy: { startDate: "asc" },
  });
  return NextResponse.json(adjustments);
}

export async function POST(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const denied = await checkAuth();
  if (denied) return denied;
  const user = await checkAuthAny();
  if (!isAuthUser(user)) return user;
  const { id } = await params;
  const parsed = createSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Dati del periodo non validi" }, { status: 400 });

  try {
    const adjustment = await createWorkTimeAdjustment(id, parsed.data, user.id);
    return NextResponse.json(adjustment, { status: 201 });
  } catch (error) {
    if (error instanceof WorkTimeAdjustmentError) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    throw error;
  }
}
