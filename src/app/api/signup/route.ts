import { NextRequest, NextResponse } from "next/server";
import {
  createAuthSession,
  hashPassword,
  SESSION_COOKIE,
  sessionCookieOptions,
} from "@/lib/auth";
import {
  createBusinessForOwner,
  createUserAccount,
  startTrialSubscription,
} from "@/lib/store";
import { DEFAULT_BUSINESS } from "@/lib/types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  try {
    const { email, password, businessName } = (await req.json()) as {
      email?: string;
      password?: string;
      businessName?: string;
    };

    const cleanEmail = email?.trim().toLowerCase() ?? "";
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      return NextResponse.json({ error: "Valid email is required" }, { status: 400 });
    }
    if (!password || password.length < 8) {
      return NextResponse.json(
        { error: "Password must be at least 8 characters" },
        { status: 400 }
      );
    }

    const user = await createUserAccount(cleanEmail, hashPassword(password));
    if (!user) {
      return NextResponse.json(
        { error: "An account with this email already exists" },
        { status: 409 }
      );
    }

    const name = businessName?.trim() || cleanEmail.split("@")[0];
    const business = await createBusinessForOwner(user.id, {
      ...DEFAULT_BUSINESS,
      name,
    });
    await startTrialSubscription(user.id);

    const token = await createAuthSession(user.id);
    const res = NextResponse.json(
      { user: { id: user.id, email: user.email }, business: { slug: business.slug } },
      { status: 201 }
    );
    res.cookies.set(
      SESSION_COOKIE,
      token,
      sessionCookieOptions(req.nextUrl.protocol === "https:")
    );
    return res;
  } catch (err) {
    console.error("Signup error:", err);
    return NextResponse.json({ error: "Signup failed" }, { status: 500 });
  }
}
