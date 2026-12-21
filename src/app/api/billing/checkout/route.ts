import { NextRequest, NextResponse } from "next/server";
import { getAuthContext } from "@/lib/auth";
import { PLAN } from "@/lib/types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  const ctx = await getAuthContext();
  if (!ctx) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const secretKey = process.env.STRIPE_SECRET_KEY;
  const priceId = process.env.STRIPE_PRICE_ID;
  if (!secretKey || !priceId) {
    return NextResponse.json(
      { error: "Payments are not configured yet", configured: false },
      { status: 503 }
    );
  }

  const origin = req.nextUrl.origin;
  const body = new URLSearchParams({
    mode: "subscription",
    success_url: `${origin}/payment?success=1`,
    cancel_url: `${origin}/payment?canceled=1`,
    "line_items[0][price]": priceId,
    "line_items[0][quantity]": "1",
    client_reference_id: ctx.user.id,
    customer_email: ctx.user.email,
    "metadata[user_id]": ctx.user.id,
    "subscription_data[metadata][user_id]": ctx.user.id,
    "subscription_data[metadata][plan]": PLAN.name,
  });

  const res = await fetch("https://api.stripe.com/v1/checkout/sessions", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${secretKey}`,
      "Content-Type": "application/x-www-form-urlencoded",
    },
    body,
  });
  const data = (await res.json()) as { url?: string; error?: { message: string } };
  if (!res.ok || !data.url) {
    console.error("Stripe checkout error:", data.error);
    return NextResponse.json(
      { error: "Could not start checkout" },
      { status: 502 }
    );
  }
  return NextResponse.json({ url: data.url });
}
