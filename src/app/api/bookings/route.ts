import { NextRequest, NextResponse } from "next/server";
import { getAuthContext } from "@/lib/auth";
import {
  createBooking,
  getBusinessBySlug,
  listBookings,
  updateBookingStatus,
} from "@/lib/store";
import type { Booking } from "@/lib/types";
import { DEMO_SLUG } from "@/lib/types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  const ctx = await getAuthContext();
  if (!ctx) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const bookings = await listBookings(ctx.business.id);
  return NextResponse.json({ bookings });
}

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as Partial<Booking> & {
      businessSlug?: string;
    };
    const { customerName, phone, service, preferredDateTime, businessSlug } =
      body;

    if (!customerName || !phone || !service || !preferredDateTime) {
      return NextResponse.json(
        { error: "customerName, phone, service and preferredDateTime are required" },
        { status: 400 }
      );
    }

    // Resolve which business this booking belongs to:
    // explicit slug (public /book page) > logged-in owner's business > demo
    let businessId = DEMO_SLUG;
    if (businessSlug) {
      const biz = await getBusinessBySlug(businessSlug);
      businessId = biz?.id ?? DEMO_SLUG;
    } else {
      const ctx = await getAuthContext();
      if (ctx) businessId = ctx.business.id;
    }

    const booking = await createBooking({
      businessId,
      customerName,
      phone,
      service,
      preferredDateTime,
    });
    return NextResponse.json({ booking }, { status: 201 });
  } catch (err) {
    console.error("Create booking error:", err);
    return NextResponse.json({ error: "Failed to save booking" }, { status: 500 });
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const ctx = await getAuthContext();
    if (!ctx) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    const { id, status } = (await req.json()) as {
      id: string;
      status: Booking["status"];
    };
    if (
      !id ||
      (status !== "new" && status !== "confirmed" && status !== "completed")
    ) {
      return NextResponse.json({ error: "Invalid payload" }, { status: 400 });
    }
    const booking = await updateBookingStatus(id, status, ctx.business.id);
    if (!booking) {
      return NextResponse.json({ error: "Booking not found" }, { status: 404 });
    }
    return NextResponse.json({ booking });
  } catch (err) {
    console.error("Update booking error:", err);
    return NextResponse.json({ error: "Failed to update booking" }, { status: 500 });
  }
}
