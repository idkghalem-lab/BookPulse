import { NextResponse } from "next/server";
import { getAuthContext } from "@/lib/auth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  const ctx = await getAuthContext();
  if (!ctx) {
    return NextResponse.json({ user: null, business: null }, { status: 401 });
  }
  return NextResponse.json({
    user: { id: ctx.user.id, email: ctx.user.email },
    business: {
      id: ctx.business.id,
      slug: ctx.business.slug,
      name: ctx.business.name,
      type: ctx.business.type,
      services: ctx.business.services,
      hours: ctx.business.hours,
      phone: ctx.business.phone,
      address: ctx.business.address,
    },
  });
}
