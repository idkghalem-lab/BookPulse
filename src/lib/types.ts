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

export interface Booking {
  id: string;
  customerName: string;
  phone: string;
  service: string;
  preferredDateTime: string;
  status: "new" | "confirmed";
  createdAt: string;
}

export interface ChatMessage {
  role: "user" | "assistant";
  content: string;
}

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
