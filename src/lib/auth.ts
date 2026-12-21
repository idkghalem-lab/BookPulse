import crypto from "crypto";
import { cookies } from "next/headers";
import {
  createSession,
  deleteSession,
  findUserById,
  getBusinessByOwner,
  getSessionUserId,
} from "./store";
import type { BusinessRecord, UserAccount } from "./types";

export const SESSION_COOKIE = "bp_session";
const SESSION_TTL_MS = 1000 * 60 * 60 * 24 * 30; // 30 days

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString("hex");
  const hash = crypto.scryptSync(password, salt, 64).toString("hex");
  return `scrypt$${salt}$${hash}`;
}

export function verifyPassword(password: string, stored: string): boolean {
  const [scheme, salt, hash] = stored.split("$");
  if (scheme !== "scrypt" || !salt || !hash) return false;
  const candidate = crypto.scryptSync(password, salt, 64);
  const expected = Buffer.from(hash, "hex");
  return candidate.length === expected.length && crypto.timingSafeEqual(candidate, expected);
}

export async function createAuthSession(userId: string): Promise<string> {
  const token = crypto.randomBytes(32).toString("hex");
  await createSession(token, userId, new Date(Date.now() + SESSION_TTL_MS));
  return token;
}

export interface AuthContext {
  user: UserAccount;
  business: BusinessRecord;
}

export async function getAuthContext(): Promise<AuthContext | null> {
  const store = await cookies();
  const token = store.get(SESSION_COOKIE)?.value;
  if (!token) return null;
  const userId = await getSessionUserId(token);
  if (!userId) return null;
  const user = await findUserById(userId);
  if (!user) return null;
  const business = await getBusinessByOwner(user.id);
  if (!business) return null;
  return { user, business };
}

export function sessionCookieOptions(secure: boolean) {
  return {
    httpOnly: true,
    sameSite: "lax" as const,
    secure,
    path: "/",
    maxAge: SESSION_TTL_MS / 1000,
  };
}

export async function destroyAuthSession(): Promise<void> {
  const store = await cookies();
  const token = store.get(SESSION_COOKIE)?.value;
  if (token) await deleteSession(token);
}
