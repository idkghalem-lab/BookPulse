import { promises as fs } from "fs";
import path from "path";
import postgres from "postgres";
import type {
  Booking,
  BusinessConfig,
  BusinessRecord,
  SessionRecord,
  Subscription,
  UserAccount,
} from "./types";
import { DEMO_BUSINESS, DEMO_SLUG, DEFAULT_BUSINESS, PLAN } from "./types";

const DATA_DIR = path.join(process.cwd(), "data");
const USERS_FILE = path.join(DATA_DIR, "users.json");
const SESSIONS_FILE = path.join(DATA_DIR, "sessions.json");
const SUBSCRIPTIONS_FILE = path.join(DATA_DIR, "subscriptions.json");
const BUSINESSES_FILE = path.join(DATA_DIR, "businesses.json");
const BOOKINGS_FILE = path.join(DATA_DIR, "bookings.json");

const usePostgres = Boolean(process.env.DATABASE_URL);

function newId(prefix: string) {
  return `${prefix}_${Date.now().toString(36)}${Math.random()
    .toString(36)
    .slice(2, 8)}`;
}

function slugify(name: string) {
  const base = name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 40);
  return base || "business";
}

// ---------- Postgres (Neon / any Postgres) ----------

let sql: postgres.Sql | null = null;
let schemaPromise: Promise<void> | null = null;

function getSql(): postgres.Sql {
  if (!sql) {
    sql = postgres(process.env.DATABASE_URL as string, {
      prepare: false,
      max: 5,
    });
  }
  return sql;
}

function ensureSchema(): Promise<void> {
  if (!schemaPromise) {
    schemaPromise = (async () => {
      const db = getSql();
      await db`
        CREATE TABLE IF NOT EXISTS users (
          id TEXT PRIMARY KEY,
          email TEXT NOT NULL UNIQUE,
          password_hash TEXT NOT NULL,
          created_at TIMESTAMPTZ NOT NULL DEFAULT now()
        )
      `;
      await db`
        CREATE TABLE IF NOT EXISTS businesses (
          id TEXT PRIMARY KEY,
          owner_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
          slug TEXT NOT NULL UNIQUE,
          name TEXT NOT NULL,
          type TEXT NOT NULL,
          services JSONB NOT NULL,
          hours TEXT NOT NULL,
          phone TEXT NOT NULL,
          address TEXT NOT NULL,
          created_at TIMESTAMPTZ NOT NULL DEFAULT now()
        )
      `;
      await db`
        CREATE TABLE IF NOT EXISTS sessions (
          token TEXT PRIMARY KEY,
          user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
          expires_at TIMESTAMPTZ NOT NULL
        )
      `;
      await db`
        CREATE TABLE IF NOT EXISTS bookings (
          id TEXT PRIMARY KEY,
          business_id TEXT NOT NULL,
          customer_name TEXT NOT NULL,
          phone TEXT NOT NULL,
          service TEXT NOT NULL,
          preferred_date_time TEXT NOT NULL,
          status TEXT NOT NULL DEFAULT 'new',
          created_at TIMESTAMPTZ NOT NULL DEFAULT now()
        )
      `;
      await db`
        CREATE TABLE IF NOT EXISTS subscriptions (
          user_id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
          status TEXT NOT NULL DEFAULT 'trialing',
          trial_ends_at TIMESTAMPTZ,
          current_period_end TIMESTAMPTZ,
          stripe_customer_id TEXT,
          created_at TIMESTAMPTZ NOT NULL DEFAULT now()
        )
      `;
      await db`ALTER TABLE bookings ADD COLUMN IF NOT EXISTS business_id TEXT`;
      await db`UPDATE bookings SET business_id = 'demo' WHERE business_id IS NULL`;
      await db`ALTER TABLE bookings ALTER COLUMN business_id SET NOT NULL`;
    })();
  }
  return schemaPromise;
}

type UserRow = {
  id: string;
  email: string;
  password_hash: string;
  created_at: Date;
};

type BusinessRow = {
  id: string;
  owner_id: string;
  slug: string;
  name: string;
  type: string;
  services: BusinessConfig["services"];
  hours: string;
  phone: string;
  address: string;
  created_at: Date;
};

type BookingRow = {
  id: string;
  business_id: string;
  customer_name: string;
  phone: string;
  service: string;
  preferred_date_time: string;
  status: Booking["status"];
  created_at: Date;
};

function toIso(d: Date | string) {
  return d instanceof Date ? d.toISOString() : new Date(d).toISOString();
}

function rowToUser(r: UserRow): UserAccount {
  return {
    id: r.id,
    email: r.email,
    passwordHash: r.password_hash,
    createdAt: toIso(r.created_at),
  };
}

function rowToBusiness(r: BusinessRow): BusinessRecord {
  return {
    id: r.id,
    ownerId: r.owner_id,
    slug: r.slug,
    name: r.name,
    type: r.type,
    services: r.services,
    hours: r.hours,
    phone: r.phone,
    address: r.address,
    createdAt: toIso(r.created_at),
  };
}

function rowToBooking(r: BookingRow): Booking {
  return {
    id: r.id,
    businessId: r.business_id,
    customerName: r.customer_name,
    phone: r.phone,
    service: r.service,
    preferredDateTime: r.preferred_date_time,
    status: r.status,
    createdAt: toIso(r.created_at),
  };
}

// ---------- Postgres implementations ----------

async function pgCreateUser(
  email: string,
  passwordHash: string
): Promise<UserAccount | null> {
  await ensureSchema();
  try {
    const [row] = await getSql()<UserRow[]>`
      INSERT INTO users (id, email, password_hash)
      VALUES (${newId("usr")}, ${email}, ${passwordHash})
      RETURNING *
    `;
    return rowToUser(row);
  } catch {
    return null; // unique violation — email already registered
  }
}

async function pgFindUserByEmail(email: string): Promise<UserAccount | null> {
  await ensureSchema();
  const rows = await getSql()<UserRow[]>`
    SELECT * FROM users WHERE lower(email) = lower(${email}) LIMIT 1
  `;
  return rows[0] ? rowToUser(rows[0]) : null;
}

async function pgFindUserById(id: string): Promise<UserAccount | null> {
  await ensureSchema();
  const rows = await getSql()<UserRow[]>`SELECT * FROM users WHERE id = ${id}`;
  return rows[0] ? rowToUser(rows[0]) : null;
}

async function pgCreateSession(
  token: string,
  userId: string,
  expiresAt: Date
): Promise<void> {
  await ensureSchema();
  await getSql()`
    INSERT INTO sessions (token, user_id, expires_at)
    VALUES (${token}, ${userId}, ${expiresAt})
  `;
}

async function pgGetSessionUserId(token: string): Promise<string | null> {
  await ensureSchema();
  const rows = await getSql()<{ user_id: string }[]>`
    SELECT user_id FROM sessions
    WHERE token = ${token} AND expires_at > now()
  `;
  return rows[0]?.user_id ?? null;
}

async function pgDeleteSession(token: string): Promise<void> {
  await ensureSchema();
  await getSql()`DELETE FROM sessions WHERE token = ${token}`;
}

type SubRow = {
  user_id: string;
  status: Subscription["status"];
  trial_ends_at: Date | null;
  current_period_end: Date | null;
  stripe_customer_id: string | null;
  created_at: Date;
};

function rowToSubscription(r: SubRow): Subscription {
  return {
    userId: r.user_id,
    status: r.status,
    trialEndsAt: r.trial_ends_at ? toIso(r.trial_ends_at) : null,
    currentPeriodEnd: r.current_period_end
      ? toIso(r.current_period_end)
      : null,
    stripeCustomerId: r.stripe_customer_id,
    createdAt: toIso(r.created_at),
  };
}

async function pgGetSubscription(userId: string): Promise<Subscription | null> {
  await ensureSchema();
  const rows = await getSql()<SubRow[]>`
    SELECT * FROM subscriptions WHERE user_id = ${userId} LIMIT 1
  `;
  return rows[0] ? rowToSubscription(rows[0]) : null;
}

async function pgSaveSubscription(sub: Subscription): Promise<Subscription> {
  await ensureSchema();
  const [row] = await getSql()<SubRow[]>`
    INSERT INTO subscriptions (user_id, status, trial_ends_at, current_period_end, stripe_customer_id)
    VALUES (${sub.userId}, ${sub.status}, ${sub.trialEndsAt}, ${sub.currentPeriodEnd}, ${sub.stripeCustomerId})
    ON CONFLICT (user_id) DO UPDATE SET
      status = EXCLUDED.status,
      trial_ends_at = EXCLUDED.trial_ends_at,
      current_period_end = EXCLUDED.current_period_end,
      stripe_customer_id = EXCLUDED.stripe_customer_id
    RETURNING *
  `;
  return rowToSubscription(row);
}

async function pgSlugExists(slug: string): Promise<boolean> {
  await ensureSchema();
  const rows = await getSql()<{ slug: string }[]>`
    SELECT slug FROM businesses WHERE slug = ${slug} LIMIT 1
  `;
  return rows.length > 0;
}

async function pgCreateBusiness(
  ownerId: string,
  config: BusinessConfig,
  slug: string
): Promise<BusinessRecord> {
  await ensureSchema();
  const id = newId("biz");
  const [row] = await getSql()<BusinessRow[]>`
    INSERT INTO businesses (id, owner_id, slug, name, type, services, hours, phone, address)
    VALUES (${id}, ${ownerId}, ${slug}, ${config.name}, ${config.type},
            ${getSql().json(config.services)}, ${config.hours}, ${config.phone}, ${config.address})
    RETURNING *
  `;
  return rowToBusiness(row);
}

async function pgGetBusinessBySlug(
  slug: string
): Promise<BusinessRecord | null> {
  await ensureSchema();
  const rows = await getSql()<BusinessRow[]>`
    SELECT * FROM businesses WHERE slug = ${slug} LIMIT 1
  `;
  return rows[0] ? rowToBusiness(rows[0]) : null;
}

async function pgGetBusinessByOwner(
  ownerId: string
): Promise<BusinessRecord | null> {
  await ensureSchema();
  const rows = await getSql()<BusinessRow[]>`
    SELECT * FROM businesses WHERE owner_id = ${ownerId}
    ORDER BY created_at ASC LIMIT 1
  `;
  return rows[0] ? rowToBusiness(rows[0]) : null;
}

async function pgUpdateBusiness(
  business: BusinessRecord
): Promise<BusinessRecord> {
  await ensureSchema();
  const [row] = await getSql()<BusinessRow[]>`
    UPDATE businesses
    SET name = ${business.name}, type = ${business.type},
        services = ${getSql().json(business.services)},
        hours = ${business.hours}, phone = ${business.phone},
        address = ${business.address}
    WHERE id = ${business.id}
    RETURNING *
  `;
  return rowToBusiness(row);
}

async function pgListBookings(businessId: string): Promise<Booking[]> {
  await ensureSchema();
  const rows = await getSql()<BookingRow[]>`
    SELECT * FROM bookings WHERE business_id = ${businessId}
    ORDER BY created_at DESC
  `;
  return rows.map(rowToBooking);
}

async function pgCreateBooking(
  input: Omit<Booking, "id" | "status" | "createdAt">
): Promise<Booking> {
  await ensureSchema();
  const id = `BK-${Date.now().toString(36).toUpperCase()}-${Math.random()
    .toString(36)
    .slice(2, 6)
    .toUpperCase()}`;
  const [row] = await getSql()<BookingRow[]>`
    INSERT INTO bookings (id, business_id, customer_name, phone, service, preferred_date_time)
    VALUES (${id}, ${input.businessId}, ${input.customerName}, ${input.phone}, ${input.service}, ${input.preferredDateTime})
    RETURNING *
  `;
  return rowToBooking(row);
}

async function pgUpdateBookingStatus(
  id: string,
  status: Booking["status"],
  businessId: string
): Promise<Booking | null> {
  await ensureSchema();
  const rows = await getSql()<BookingRow[]>`
    UPDATE bookings SET status = ${status}
    WHERE id = ${id} AND business_id = ${businessId}
    RETURNING *
  `;
  return rows[0] ? rowToBooking(rows[0]) : null;
}

// ---------- JSON file fallback (local dev / zero setup) ----------

async function ensureDataDir() {
  await fs.mkdir(DATA_DIR, { recursive: true });
}

async function readJson<T>(file: string, fallback: T): Promise<T> {
  try {
    const raw = await fs.readFile(file, "utf-8");
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

async function writeJson(file: string, data: unknown) {
  await ensureDataDir();
  await fs.writeFile(file, JSON.stringify(data, null, 2), "utf-8");
}

function normalizeBooking(b: Partial<Booking> & { id: string }): Booking {
  return {
    businessId: b.businessId ?? DEMO_SLUG,
    customerName: b.customerName ?? "",
    phone: b.phone ?? "",
    service: b.service ?? "",
    preferredDateTime: b.preferredDateTime ?? "",
    status: b.status ?? "new",
    createdAt: b.createdAt ?? new Date().toISOString(),
    id: b.id,
  };
}

async function jsonCreateUser(
  email: string,
  passwordHash: string
): Promise<UserAccount | null> {
  const users = await readJson<UserAccount[]>(USERS_FILE, []);
  if (users.some((u) => u.email.toLowerCase() === email.toLowerCase())) {
    return null;
  }
  const user: UserAccount = {
    id: newId("usr"),
    email,
    passwordHash,
    createdAt: new Date().toISOString(),
  };
  users.push(user);
  await writeJson(USERS_FILE, users);
  return user;
}

async function jsonFindUserByEmail(
  email: string
): Promise<UserAccount | null> {
  const users = await readJson<UserAccount[]>(USERS_FILE, []);
  return (
    users.find((u) => u.email.toLowerCase() === email.toLowerCase()) ?? null
  );
}

async function jsonFindUserById(id: string): Promise<UserAccount | null> {
  const users = await readJson<UserAccount[]>(USERS_FILE, []);
  return users.find((u) => u.id === id) ?? null;
}

async function jsonCreateSession(
  token: string,
  userId: string,
  expiresAt: Date
): Promise<void> {
  const sessions = await readJson<SessionRecord[]>(SESSIONS_FILE, []);
  sessions.push({ token, userId, expiresAt: expiresAt.toISOString() });
  await writeJson(SESSIONS_FILE, sessions);
}

async function jsonGetSessionUserId(token: string): Promise<string | null> {
  const sessions = await readJson<SessionRecord[]>(SESSIONS_FILE, []);
  const s = sessions.find(
    (x) => x.token === token && new Date(x.expiresAt).getTime() > Date.now()
  );
  return s?.userId ?? null;
}

async function jsonDeleteSession(token: string): Promise<void> {
  const sessions = await readJson<SessionRecord[]>(SESSIONS_FILE, []);
  await writeJson(
    SESSIONS_FILE,
    sessions.filter((x) => x.token !== token)
  );
}

async function jsonGetSubscriptions(): Promise<Subscription[]> {
  return readJson<Subscription[]>(SUBSCRIPTIONS_FILE, []);
}

async function jsonSaveSubscription(
  sub: Subscription
): Promise<Subscription> {
  const subs = await jsonGetSubscriptions();
  const idx = subs.findIndex((s) => s.userId === sub.userId);
  if (idx === -1) subs.push(sub);
  else subs[idx] = sub;
  await writeJson(SUBSCRIPTIONS_FILE, subs);
  return sub;
}

async function jsonSlugExists(slug: string): Promise<boolean> {
  const businesses = await readJson<BusinessRecord[]>(BUSINESSES_FILE, []);
  return businesses.some((b) => b.slug === slug);
}

async function jsonCreateBusiness(
  ownerId: string,
  config: BusinessConfig,
  slug: string
): Promise<BusinessRecord> {
  const businesses = await readJson<BusinessRecord[]>(BUSINESSES_FILE, []);
  const business: BusinessRecord = {
    id: newId("biz"),
    ownerId,
    slug,
    ...config,
    createdAt: new Date().toISOString(),
  };
  businesses.push(business);
  await writeJson(BUSINESSES_FILE, businesses);
  return business;
}

async function jsonGetBusinesses(): Promise<BusinessRecord[]> {
  return readJson<BusinessRecord[]>(BUSINESSES_FILE, []);
}

async function jsonUpdateBusiness(
  business: BusinessRecord
): Promise<BusinessRecord> {
  const businesses = await readJson<BusinessRecord[]>(BUSINESSES_FILE, []);
  const idx = businesses.findIndex((b) => b.id === business.id);
  if (idx === -1) return business;
  businesses[idx] = business;
  await writeJson(BUSINESSES_FILE, businesses);
  return business;
}

async function jsonListBookings(businessId: string): Promise<Booking[]> {
  const bookings = await readJson<Booking[]>(BOOKINGS_FILE, []);
  return bookings
    .map(normalizeBooking)
    .filter((b) => b.businessId === businessId)
    .sort(
      (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    );
}

async function jsonCreateBooking(
  input: Omit<Booking, "id" | "status" | "createdAt">
): Promise<Booking> {
  const bookings = await readJson<Booking[]>(BOOKINGS_FILE, []);
  const booking: Booking = {
    ...input,
    id: `BK-${Date.now().toString(36).toUpperCase()}-${Math.random()
      .toString(36)
      .slice(2, 6)
      .toUpperCase()}`,
    status: "new",
    createdAt: new Date().toISOString(),
  };
  bookings.push(booking);
  await writeJson(BOOKINGS_FILE, bookings);
  return booking;
}

async function jsonUpdateBookingStatus(
  id: string,
  status: Booking["status"],
  businessId: string
): Promise<Booking | null> {
  const bookings = await readJson<Booking[]>(BOOKINGS_FILE, []);
  const booking = bookings.find(
    (b) => b.id === id && (b.businessId ?? DEMO_SLUG) === businessId
  );
  if (!booking) return null;
  booking.status = status;
  await writeJson(BOOKINGS_FILE, bookings);
  return normalizeBooking(booking);
}

// ---------- Public API ----------

export function createUserAccount(
  email: string,
  passwordHash: string
): Promise<UserAccount | null> {
  return usePostgres ? pgCreateUser(email, passwordHash) : jsonCreateUser(email, passwordHash);
}

export function findUserByEmail(email: string): Promise<UserAccount | null> {
  return usePostgres ? pgFindUserByEmail(email) : jsonFindUserByEmail(email);
}

export function findUserById(id: string): Promise<UserAccount | null> {
  return usePostgres ? pgFindUserById(id) : jsonFindUserById(id);
}

export function createSession(
  token: string,
  userId: string,
  expiresAt: Date
): Promise<void> {
  return usePostgres
    ? pgCreateSession(token, userId, expiresAt)
    : jsonCreateSession(token, userId, expiresAt);
}

export function getSessionUserId(token: string): Promise<string | null> {
  return usePostgres ? pgGetSessionUserId(token) : jsonGetSessionUserId(token);
}

export function deleteSession(token: string): Promise<void> {
  return usePostgres ? pgDeleteSession(token) : jsonDeleteSession(token);
}

async function slugTaken(slug: string): Promise<boolean> {
  if (slug === DEMO_SLUG) return true;
  return usePostgres ? pgSlugExists(slug) : jsonSlugExists(slug);
}

export async function createBusinessForOwner(
  ownerId: string,
  config: BusinessConfig
): Promise<BusinessRecord> {
  const base = slugify(config.name || "business");
  let slug = base;
  let i = 0;
  while (await slugTaken(slug)) {
    i += 1;
    slug = `${base}-${Math.random().toString(36).slice(2, 6)}`;
    if (i > 20) slug = `${base}-${Date.now().toString(36)}`;
  }
  return usePostgres
    ? pgCreateBusiness(ownerId, config, slug)
    : jsonCreateBusiness(ownerId, config, slug);
}

export async function getBusinessBySlug(
  slug: string
): Promise<BusinessRecord | null> {
  if (slug === DEMO_SLUG) return DEMO_BUSINESS;
  if (usePostgres) return pgGetBusinessBySlug(slug);
  const businesses = await jsonGetBusinesses();
  return businesses.find((b) => b.slug === slug) ?? null;
}

export function getBusinessByOwner(
  ownerId: string
): Promise<BusinessRecord | null> {
  if (usePostgres) return pgGetBusinessByOwner(ownerId);
  return jsonGetBusinesses().then(
    (bs) => bs.find((b) => b.ownerId === ownerId) ?? null
  );
}

export function updateBusiness(
  business: BusinessRecord
): Promise<BusinessRecord> {
  return usePostgres
    ? pgUpdateBusiness(business)
    : jsonUpdateBusiness(business);
}

export function listBookings(businessId: string): Promise<Booking[]> {
  return usePostgres ? pgListBookings(businessId) : jsonListBookings(businessId);
}

export function createBooking(
  input: Omit<Booking, "id" | "status" | "createdAt">
): Promise<Booking> {
  return usePostgres ? pgCreateBooking(input) : jsonCreateBooking(input);
}

export function updateBookingStatus(
  id: string,
  status: Booking["status"],
  businessId: string
): Promise<Booking | null> {
  return usePostgres
    ? pgUpdateBookingStatus(id, status, businessId)
    : jsonUpdateBookingStatus(id, status, businessId);
}

export function getSubscription(
  userId: string
): Promise<Subscription | null> {
  return usePostgres
    ? pgGetSubscription(userId)
    : jsonGetSubscriptions().then(
        (subs) => subs.find((s) => s.userId === userId) ?? null
      );
}

export function saveSubscription(
  sub: Subscription
): Promise<Subscription> {
  return usePostgres ? pgSaveSubscription(sub) : jsonSaveSubscription(sub);
}

export async function startTrialSubscription(
  userId: string
): Promise<Subscription> {
  const existing = await getSubscription(userId);
  if (existing) return existing;
  const now = Date.now();
  return saveSubscription({
    userId,
    status: "trialing",
    trialEndsAt: new Date(now + PLAN.trialDays * 24 * 60 * 60 * 1000).toISOString(),
    currentPeriodEnd: null,
    stripeCustomerId: null,
    createdAt: new Date(now).toISOString(),
  });
}

export { DEFAULT_BUSINESS };
