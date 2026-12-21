import { NextRequest, NextResponse } from "next/server";
import {
  createAuthSession,
  SESSION_COOKIE,
  sessionCookieOptions,
  verifyPassword,
} from "@/lib/auth";
import { findUserByEmail } from "@/lib/store";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  try {
    const { email, password } = (await req.json()) as {
      email?: string;
      password?: string;
    };

    const user = await findUserByEmail(email?.trim() ?? "");
    if (!user || !password || !verifyPassword(password, user.passwordHash)) {
      return NextResponse.json(
        { error: "Invalid email or password" },
        { status: 401 }
      );
    }

    const token = await createAuthSession(user.id);
    const res = NextResponse.json({
      user: { id: user.id, email: user.email },
    });
    res.cookies.set(
      SESSION_COOKIE,
      token,
      sessionCookieOptions(req.nextUrl.protocol === "https:")
    );
    return res;
  } catch (err) {
    console.error("Login error:", err);
    return NextResponse.json({ error: "Login failed" }, { status: 500 });
  }
}
