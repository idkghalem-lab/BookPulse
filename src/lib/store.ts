import { promises as fs } from "fs";
import path from "path";
import type { Booking, BusinessConfig } from "./types";
import { SAMPLE_BUSINESS } from "./types";

const DATA_DIR = path.join(process.cwd(), "data");
const BOOKINGS_FILE = path.join(DATA_DIR, "bookings.json");
const BUSINESS_FILE = path.join(DATA_DIR, "business.json");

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

export async function listBookings(): Promise<Booking[]> {
  const bookings = await readJson<Booking[]>(BOOKINGS_FILE, []);
  return bookings.sort(
    (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
  );
}

export async function createBooking(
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

export async function updateBookingStatus(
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

export async function getBusiness(): Promise<BusinessConfig> {
  const business = await readJson<BusinessConfig | null>(BUSINESS_FILE, null);
  return business ?? SAMPLE_BUSINESS;
}

export async function saveBusiness(business: BusinessConfig): Promise<BusinessConfig> {
  await writeJson(BUSINESS_FILE, business);
  return business;
}
