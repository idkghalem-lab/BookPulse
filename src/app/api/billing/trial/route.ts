import { NextResponse } from "next/server";
import { getAuthContext } from "@/lib/auth";
import { startTrialSubscription } from "@/lib/store";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST() {
  const ctx = await getAuthContext();
  if (!ctx) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const sub = await startTrialSubscription(ctx.user.id);
  return NextResponse.json({ subscription: sub });
}
