import type { BusinessConfig, ChatMessage } from "./types";

export interface BookingDraft {
  customerName: string;
  phone: string;
  service: string;
  preferredDateTime: string;
}

export interface ReceptionistResult {
  reply: string;
  booking?: BookingDraft;
}

const BOOKING_RE =
  /\[\[BOOKING\]\]\s*(\{[\s\S]*?\})/;

export function extractBooking(text: string): {
  reply: string;
  booking?: BookingDraft;
} {
  const match = text.match(BOOKING_RE);
  if (!match) return { reply: text };
  try {
    const raw = JSON.parse(match[1]) as Record<string, string>;
    const booking: BookingDraft = {
      customerName: raw.customerName ?? raw.name ?? "",
      phone: raw.phone ?? "",
      service: raw.service ?? "",
      preferredDateTime: raw.preferredDateTime ?? raw.datetime ?? "",
    };
    return { reply: text.replace(match[0], "").trim(), booking };
  } catch {
    return { reply: text.replace(match[0], "").trim() };
  }
}

function userTexts(messages: ChatMessage[]): string[] {
  return messages.filter((m) => m.role === "user").map((m) => m.content);
}

function allUserText(messages: ChatMessage[]): string {
  return userTexts(messages).join("\n");
}

const PHONE_RE =
  /(?:\+?1[\s.-]?)?\(?\d{3}\)?[\s.-]?\d{3}[\s.-]?\d{4}\b/;
const NAME_RE =
  /(?:my name is|this is|i'?m|i am|name'?s)[ \t]+([A-Za-z][a-zA-Z'-]*(?:[ \t]+[A-Za-z][a-zA-Z'-]*){0,2})/i;
const DATE_PART =
  "(?:today|tomorrow|tonight|monday|tuesday|wednesday|thursday|friday|saturday|sunday|jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?|\\d{1,2}\\/\\d{1,2}(?:\\/\\d{2,4})?)";
const TIME_PART =
  "(?:\\d{1,2}(?::\\d{2})?[ \\t]*(?:a\\.?m\\.?|p\\.?m\\.?)|noon|morning|afternoon|evening)";
const DATETIME_RE = new RegExp(
  `\\b${DATE_PART}(?:[ \\t]+(?:at[ \\t]+)?${TIME_PART})?|\\b${TIME_PART}\\b|\\b(?:asap|urgent)\\b`,
  "i"
);

function findService(business: BusinessConfig, text: string): string {
  const lower = text.toLowerCase();
  for (const s of business.services) {
    const words = s.name.toLowerCase().split(/\s+/).filter((w) => w.length > 3);
    if (words.some((w) => lower.includes(w)) || lower.includes(s.name.toLowerCase())) {
      return s.name;
    }
  }
  return "";
}

function extractBookingFields(
  business: BusinessConfig,
  messages: ChatMessage[]
): BookingDraft {
  const text = allUserText(messages);
  const phoneMatch = text.match(PHONE_RE);
  const nameMatch = text.match(NAME_RE);
  const dtMatch = text.match(DATETIME_RE);
  return {
    customerName: nameMatch ? nameMatch[1].trim() : "",
    phone: phoneMatch ? phoneMatch[0].trim() : "",
    service: findService(business, text),
    preferredDateTime: dtMatch ? dtMatch[0].trim() : "",
  };
}

function missingFields(d: BookingDraft): string[] {
  const missing: string[] = [];
  if (!d.customerName) missing.push("your full name");
  if (!d.phone) missing.push("your phone number");
  if (!d.service) missing.push("the service you need");
  if (!d.preferredDateTime) missing.push("your preferred date and time");
  return missing;
}

function answerQuestion(business: BusinessConfig, q: string): string | null {
  const lower = q.toLowerCase();
  const servicesList = business.services
    .map((s) => `• ${s.name} — ${s.price}`)
    .join("\n");

  if (/price|cost|how much|rate|charge|quote/.test(lower)) {
    return `Here are our services and pricing:\n${servicesList}\n\nWould you like to book an appointment?`;
  }
  if (/hour|open|close|when|available|schedule/.test(lower)) {
    return `We're open ${business.hours}. Would you like to schedule a visit?`;
  }
  if (/where|location|address|located|area|serve/.test(lower)) {
    return `We're located at ${business.address}. We serve the surrounding metro area. Want to book a visit?`;
  }
  if (/emergency|urgent|leak|burst|flood|no hot water|backup/.test(lower)) {
    return `That sounds urgent — we offer emergency service ${business.hours.includes("24/7") ? "24/7" : "during business hours"}. Our emergency dispatch fee is $249. Can I get your name and phone number to send someone out?`;
  }
  if (/service|offer|do you|what do you/.test(lower)) {
    return `We offer:\n${servicesList}\n\nWhat do you need help with?`;
  }
  if (/phone|call|number|contact/.test(lower)) {
    return `You can reach our office at ${business.phone}. Or I can book you an appointment right here — what's your name?`;
  }
  return null;
}

export function fallbackReceptionist(
  business: BusinessConfig,
  messages: ChatMessage[]
): ReceptionistResult {
  const lastUser = [...messages].reverse().find((m) => m.role === "user");
  const lastText = lastUser?.content ?? "";

  const draft = extractBookingFields(business, messages);
  const missing = missingFields(draft);

  // All fields collected -> confirm + emit booking
  if (missing.length === 0) {
    const reply = `Perfect, ${draft.customerName}! I've got you down for ${draft.service} on ${draft.preferredDateTime}. We'll call or text you at ${draft.phone} to confirm. Is there anything else I can help with?`;
    return {
      reply,
      booking: {
        customerName: draft.customerName,
        phone: draft.phone,
        service: draft.service,
        preferredDateTime: draft.preferredDateTime,
      },
    };
  }

  const answer = answerQuestion(business, lastText);

  if (missing.length === 4) {
    // Nothing collected yet
    if (answer) return { reply: answer };
    return {
      reply: `Hi! Thanks for reaching out to ${business.name}. How can I help you today — a question about our services, or would you like to book an appointment?`,
    };
  }

  const next = missing[0];
  const collected = [
    draft.customerName && `Name: ${draft.customerName}`,
    draft.phone && `Phone: ${draft.phone}`,
    draft.service && `Service: ${draft.service}`,
    draft.preferredDateTime && `Time: ${draft.preferredDateTime}`,
  ].filter(Boolean);

  const prefix = answer ? `${answer}\n\n` : "Thanks for that! ";
  const summary = collected.length
    ? `\n\nSo far I have:\n${collected.map((c) => `• ${c}`).join("\n")}`
    : "";

  return {
    reply: `${prefix}To finish booking your appointment, could you please share ${next}?${summary}`,
  };
}
