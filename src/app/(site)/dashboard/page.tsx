import { redirect } from "next/navigation";
import { getAuthContext } from "@/lib/auth";
import DashboardClient from "@/components/DashboardClient";

export const dynamic = "force-dynamic";

export default async function DashboardPage() {
  const ctx = await getAuthContext();
  if (!ctx) redirect("/login");
  return <DashboardClient business={ctx.business} email={ctx.user.email} />;
}
