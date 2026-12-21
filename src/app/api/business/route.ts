import { NextRequest, NextResponse } from "next/server";
import { getAuthContext } from "@/lib/auth";
import { updateBusiness } from "@/lib/store";
import type { BusinessConfig } from "@/lib/types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  const ctx = await getAuthContext();
  if (!ctx) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const b = ctx.business;
  return NextResponse.json({
    business: {
      slug: b.slug,
      name: b.name,
      type: b.type,
      services: b.services,
      hours: b.hours,
      phone: b.phone,
      address: b.address,
    },
  });
}

export async function PUT(req: NextRequest) {
  try {
    const ctx = await getAuthContext();
    if (!ctx) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    const body = (await req.json()) as Partial<BusinessConfig>;
    const current = ctx.business;
    const merged = {
      ...current,
      name: body.name ?? current.name,
      type: body.type ?? current.type,
      services: Array.isArray(body.services) ? body.services : current.services,
      hours: body.hours ?? current.hours,
      phone: body.phone ?? current.phone,
      address: body.address ?? current.address,
    };
    const business = await updateBusiness(merged);
    return NextResponse.json({
      business: {
        slug: business.slug,
        name: business.name,
        type: business.type,
        services: business.services,
        hours: business.hours,
        phone: business.phone,
        address: business.address,
      },
    });
  } catch (err) {
    console.error("Save business error:", err);
    return NextResponse.json({ error: "Failed to save business" }, { status: 500 });
  }
}
