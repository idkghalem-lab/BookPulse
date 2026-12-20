import { promises as fs } from "fs";
import path from "path";
import postgres from "postgres";
import type { Booking, BusinessConfig } from "./types";
import { SAMPLE_BUSINESS } from "./types";

const DATA_DIR = path.join(process.cwd(), "data");
const BOOKINGS_FILE = path.join(DATA_DIR, "bookings.json");
const BUSINESS_FILE = path.join(DATA_DIR, "business.json");

const usePostgres = Boolean(process.env.DATABASE_URL);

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
        CREATE TABLE IF NOT EXISTS bookings (
          id TEXT PRIMARY KEY,
          customer_name TEXT NOT NULL,
          phone TEXT NOT NULL,
          service TEXT NOT NULL,
          preferred_date_time TEXT NOT NULL,
          status TEXT NOT NULL DEFAULT 'new',
          created_at TIMESTAMPTZ NOT NULL DEFAULT now()
        )
      `;
      await db`
        CREATE TABLE IF NOT EXISTS business_config (
          id INTEGER PRIMARY KEY CHECK (id = 1),
          data JSONB NOT NULL
        )
      `;
    })();
  }
  return schemaPromise;
}

type BookingRow = {
  id: string;
  customer_name: string;
  phone: string;
  service: string;
  preferred_date_time: string;
  status: Booking["status"];
  created_at: Date;
};

function rowToBooking(r: BookingRow): Booking {
  return {
    id: r.id,
    customerName: r.customer_name,
    phone: r.phone,
    service: r.service,
    preferredDateTime: r.preferred_date_time,
    status: r.status,
    createdAt:
      r.created_at instanceof Date
        ? r.created_at.toISOString()
        : new Date(r.created_at).toISOString(),
  };
}

async function pgListBookings(): Promise<Booking[]> {
  await ensureSchema();
  const rows = await getSql()<BookingRow[]>`
    SELECT * FROM bookings ORDER BY created_at DESC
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
    INSERT INTO bookings (id, customer_name, phone, service, preferred_date_time)
    VALUES (${id}, ${input.customerName}, ${input.phone}, ${input.service}, ${input.preferredDateTime})
    RETURNING *
  `;
  return rowToBooking(row);
}

async function pgUpdateBookingStatus(
  id: string,
  status: Booking["status"]
): Promise<Booking | null> {
  await ensureSchema();
  const rows = await getSql()<BookingRow[]>`
    UPDATE bookings SET status = ${status} WHERE id = ${id} RETURNING *
  `;
  return rows[0] ? rowToBooking(rows[0]) : null;
}

async function pgGetBusiness(): Promise<BusinessConfig> {
  await ensureSchema();
  const rows = await getSql()<{ data: BusinessConfig }[]>`
    SELECT data FROM business_config WHERE id = 1
  `;
  return rows[0]?.data ?? SAMPLE_BUSINESS;
}

async function pgSaveBusiness(business: BusinessConfig): Promise<BusinessConfig> {
  await ensureSchema();
  await getSql()`
    INSERT INTO business_config (id, data) VALUES (1, ${getSql().json(business)})
    ON CONFLICT (id) DO UPDATE SET data = EXCLUDED.data
  `;
  return business;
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

async function jsonListBookings(): Promise<Booking[]> {
  const bookings = await readJson<Booking[]>(BOOKINGS_FILE, []);
  return bookings.sort(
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
  status: Booking["status"]
): Promise<Booking | null> {
  const bookings = await readJson<Booking[]>(BOOKINGS_FILE, []);
  const booking = bookings.find((b) => b.id === id);
  if (!booking) return null;
  booking.status = status;
  await writeJson(BOOKINGS_FILE, bookings);
  return booking;
}

async function jsonGetBusiness(): Promise<BusinessConfig> {
  const business = await readJson<BusinessConfig | null>(BUSINESS_FILE, null);
  return business ?? SAMPLE_BUSINESS;
}

async function jsonSaveBusiness(
  business: BusinessConfig
): Promise<BusinessConfig> {
  await writeJson(BUSINESS_FILE, business);
  return business;
}

// ---------- Public API ----------

export function listBookings(): Promise<Booking[]> {
  return usePostgres ? pgListBookings() : jsonListBookings();
}

export function createBooking(
  input: Omit<Booking, "id" | "status" | "createdAt">
): Promise<Booking> {
  return usePostgres ? pgCreateBooking(input) : jsonCreateBooking(input);
}

export function updateBookingStatus(
  id: string,
  status: Booking["status"]
): Promise<Booking | null> {
  return usePostgres
    ? pgUpdateBookingStatus(id, status)
    : jsonUpdateBookingStatus(id, status);
}

export function getBusiness(): Promise<BusinessConfig> {
  return usePostgres ? pgGetBusiness() : jsonGetBusiness();
}

export function saveBusiness(
  business: BusinessConfig
): Promise<BusinessConfig> {
  return usePostgres ? pgSaveBusiness(business) : jsonSaveBusiness(business);
}
