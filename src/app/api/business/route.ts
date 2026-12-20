import { NextRequest, NextResponse } from "next/server";
import { getBusiness, saveBusiness } from "@/lib/store";
import type { BusinessConfig } from "@/lib/types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  const business = await getBusiness();
  return NextResponse.json({ business });
}

export async function PUT(req: NextRequest) {
  try {
    const body = (await req.json()) as Partial<BusinessConfig>;
    const current = await getBusiness();
    const merged: BusinessConfig = {
      name: body.name ?? current.name,
      type: body.type ?? current.type,
      services: Array.isArray(body.services) ? body.services : current.services,
      hours: body.hours ?? current.hours,
      phone: body.phone ?? current.phone,
      address: body.address ?? current.address,
    };
    const business = await saveBusiness(merged);
    return NextResponse.json({ business });
  } catch (err) {
    console.error("Save business error:", err);
    return NextResponse.json({ error: "Failed to save business" }, { status: 500 });
  }
}
