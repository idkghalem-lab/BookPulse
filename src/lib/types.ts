export interface BusinessService {
  name: string;
  price: string;
}

export interface BusinessConfig {
  name: string;
  type: string;
  services: BusinessService[];
  hours: string;
  phone: string;
  address: string;
}

export interface BusinessRecord extends BusinessConfig {
  id: string;
  ownerId: string;
  slug: string;
  createdAt: string;
}

export interface UserAccount {
  id: string;
  email: string;
  passwordHash: string;
  createdAt: string;
}

export interface SessionRecord {
  token: string;
  userId: string;
  expiresAt: string;
}

export interface Booking {
  id: string;
  businessId: string;
  customerName: string;
  phone: string;
  service: string;
  preferredDateTime: string;
  status: "new" | "confirmed" | "completed";
  createdAt: string;
}

export type SubscriptionStatus =
  | "trialing"
  | "active"
  | "past_due"
  | "canceled";

export interface Subscription {
  userId: string;
  status: SubscriptionStatus;
  trialEndsAt: string | null;
  currentPeriodEnd: string | null;
  stripeCustomerId: string | null;
  createdAt: string;
}

export const PLAN = {
  name: "Pro",
  priceMonthly: 49,
  trialDays: 7,
} as const;

export interface ChatMessage {
  role: "user" | "assistant";
  content: string;
}

export const DEMO_SLUG = "demo";

export const SAMPLE_BUSINESS: BusinessConfig = {
  name: "RapidFlow Plumbing",
  type: "Plumbing",
  services: [
    { name: "Drain Cleaning", price: "$149" },
    { name: "Water Heater Repair", price: "$199 diagnostic" },
    { name: "Leak Detection & Repair", price: "$129 service call" },
    { name: "Toilet Repair / Replacement", price: "$99 service call" },
    { name: "Emergency Plumbing (24/7)", price: "$249 dispatch fee" },
  ],
  hours: "Mon–Fri 7:00 AM – 6:00 PM, Sat 8:00 AM – 2:00 PM, Sun emergency only",
  phone: "(512) 555-0142",
  address: "1847 S Congress Ave, Austin, TX 78704",
};

export const DEMO_BUSINESS: BusinessRecord = {
  id: "demo",
  ownerId: "",
  slug: DEMO_SLUG,
  createdAt: "",
  ...SAMPLE_BUSINESS,
};

export const DEFAULT_BUSINESS: BusinessConfig = {
  name: "",
  type: "Local Service",
  services: [
    { name: "General Service Call", price: "Call for pricing" },
    { name: "Emergency Service", price: "Call for pricing" },
  ],
  hours: "Mon–Fri 9:00 AM – 5:00 PM",
  phone: "",
  address: "",
};
