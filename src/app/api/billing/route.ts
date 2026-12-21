import { NextResponse } from "next/server";
import { getAuthContext } from "@/lib/auth";
import { getSubscription } from "@/lib/store";
import { PLAN } from "@/lib/types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  const ctx = await getAuthContext();
  if (!ctx) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const sub = await getSubscription(ctx.user.id);
  const trialDaysLeft =
    sub?.status === "trialing" && sub.trialEndsAt
      ? Math.max(
          0,
          Math.ceil(
            (new Date(sub.trialEndsAt).getTime() - Date.now()) /
              (24 * 60 * 60 * 1000)
          )
        )
      : null;

  return NextResponse.json({
    plan: PLAN,
    subscription: sub,
    trialDaysLeft,
    stripeEnabled: Boolean(
      process.env.STRIPE_SECRET_KEY && process.env.STRIPE_PRICE_ID
    ),
  });
}
