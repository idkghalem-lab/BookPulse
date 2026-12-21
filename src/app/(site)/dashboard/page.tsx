import { redirect } from "next/navigation";
import { getAuthContext } from "@/lib/auth";
import { getSubscription } from "@/lib/store";
import DashboardClient from "@/components/DashboardClient";

export const dynamic = "force-dynamic";

export default async function DashboardPage() {
  const ctx = await getAuthContext();
  if (!ctx) redirect("/login");

  const sub = await getSubscription(ctx.user.id);
  // eslint-disable-next-line react-hooks/purity -- server component, evaluated once per request
  const now = Date.now();
  const trialExpired =
    sub?.status === "trialing" &&
    sub.trialEndsAt &&
    new Date(sub.trialEndsAt).getTime() <= now;
  const unpaid = sub?.status === "past_due" || sub?.status === "canceled";
  if (trialExpired || unpaid) redirect("/payment");

  return (
    <DashboardClient
      business={ctx.business}
      email={ctx.user.email}
      subscription={sub}
    />
  );
}
