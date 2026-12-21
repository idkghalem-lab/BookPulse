import { NextRequest, NextResponse } from "next/server";
import crypto from "crypto";
import { getSubscription, saveSubscription } from "@/lib/store";
import type { Subscription } from "@/lib/types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function verifyStripeSignature(
  payload: string,
  header: string,
  secret: string
): boolean {
  const parts = Object.fromEntries(
    header.split(",").map((kv) => kv.split("=", 2) as [string, string])
  );
  const timestamp = parts.t;
  const signatures = header
    .split(",")
    .filter((kv) => kv.startsWith("v1="))
    .map((kv) => kv.slice(3));
  if (!timestamp || signatures.length === 0) return false;

  const expected = crypto
    .createHmac("sha256", secret)
    .update(`${timestamp}.${payload}`)
    .digest("hex");
  return signatures.some((sig) => {
    const a = Buffer.from(sig);
    const b = Buffer.from(expected);
    return a.length === b.length && crypto.timingSafeEqual(a, b);
  });
}

async function applySubscriptionUpdate(
  userId: string,
  patch: Partial<Subscription>
) {
  const existing = await getSubscription(userId);
  if (!existing) return;
  await saveSubscription({ ...existing, ...patch });
}

export async function POST(req: NextRequest) {
  const webhookSecret = process.env.STRIPE_WEBHOOK_SECRET;
  if (!webhookSecret) {
    return NextResponse.json(
      { error: "Stripe webhook not configured" },
      { status: 503 }
    );
  }

  const payload = await req.text();
  const signature = req.headers.get("stripe-signature") ?? "";
  if (!verifyStripeSignature(payload, signature, webhookSecret)) {
    return NextResponse.json({ error: "Invalid signature" }, { status: 400 });
  }

  let event: {
    type: string;
    data: { object: Record<string, unknown> };
  };
  try {
    event = JSON.parse(payload);
  } catch {
    return NextResponse.json({ error: "Invalid payload" }, { status: 400 });
  }

  const obj = event.data.object;
  const userId =
    (obj.client_reference_id as string | undefined) ??
    ((obj.metadata as Record<string, string> | undefined)?.user_id as
      | string
      | undefined);

  try {
    switch (event.type) {
      case "checkout.session.completed": {
        if (userId) {
          await applySubscriptionUpdate(userId, {
            status: "active",
            stripeCustomerId:
              (obj.customer as string | undefined) ?? null,
          });
        }
        break;
      }
      case "customer.subscription.updated":
      case "customer.subscription.created": {
        const subUserId =
          userId ??
          ((obj.metadata as Record<string, string> | undefined)?.user_id as
            | string
            | undefined);
        const status = obj.status as string;
        const periodEnd = obj.current_period_end as number | undefined;
        if (subUserId) {
          await applySubscriptionUpdate(subUserId, {
            status:
              status === "active" || status === "trialing"
                ? status === "trialing"
                  ? "trialing"
                  : "active"
                : status === "past_due" || status === "unpaid"
                  ? "past_due"
                  : "canceled",
            currentPeriodEnd: periodEnd
              ? new Date(periodEnd * 1000).toISOString()
              : null,
          });
        }
        break;
      }
      case "customer.subscription.deleted": {
        const subUserId =
          userId ??
          ((obj.metadata as Record<string, string> | undefined)?.user_id as
            | string
            | undefined);
        if (subUserId) {
          await applySubscriptionUpdate(subUserId, { status: "canceled" });
        }
        break;
      }
      case "invoice.payment_failed": {
        const subUserId =
          ((obj.subscription_details as Record<string, unknown> | undefined)
            ?.metadata as Record<string, string> | undefined)?.user_id ??
          ((obj.lines as { data?: { metadata?: Record<string, string> }[] })
            ?.data?.[0]?.metadata?.user_id);
        if (subUserId) {
          await applySubscriptionUpdate(subUserId, { status: "past_due" });
        }
        break;
      }
      default:
        break;
    }
  } catch (err) {
    console.error("Webhook handling error:", err);
    return NextResponse.json({ error: "Webhook failed" }, { status: 500 });
  }

  return NextResponse.json({ received: true });
}
