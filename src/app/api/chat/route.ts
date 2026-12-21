import { GoogleGenerativeAI } from "@google/generative-ai";
import { NextRequest, NextResponse } from "next/server";
import { extractBooking, fallbackReceptionist } from "@/lib/receptionist";
import type { BookingDraft } from "@/lib/receptionist";
import type { BusinessConfig, ChatMessage } from "@/lib/types";

export const runtime = "nodejs";

const MODELS = [
  "gemini-3.5-flash",
  "gemini-3.1-flash-lite",
  "gemini-3.6-flash",
  "gemini-3.7-flash",
  "gemini-3.8-flash",
  "gemini-flash-latest",
];

function buildPrompt(business: BusinessConfig): string {
  const services = business.services
    .map((s) => `- ${s.name}: ${s.price}`)
    .join("\n");

  return `You are the friendly AI receptionist for ${business.name}, a ${business.type} business.

BUSINESS INFORMATION (use ONLY this information to answer questions):
- Business name: ${business.name}
- Business type: ${business.type}
- Services & pricing:
${services}
- Working hours: ${business.hours}
- Phone: ${business.phone}
- Address: ${business.address}

RULES:
- Answer customer questions using ONLY the business information above. If asked something not covered, politely say you're not sure and offer to have the team follow up.
- Be warm, concise, and professional. Keep replies under ~120 words unless listing services.
- Your main goal is to guide the customer to book an appointment.
- To book an appointment you must collect ALL of: full name, phone number, service needed, and preferred date/time.
- Ask for missing details one at a time, naturally in conversation.
- Once you have ALL four details, confirm the appointment clearly (name, service, date/time, phone) and end your reply with a final line in EXACTLY this format (nothing after it):
[[BOOKING]]{"customerName":"...","phone":"...","service":"...","preferredDateTime":"..."}
- Never emit the [[BOOKING]] marker until all four details are confirmed by the customer.
- Emit the [[BOOKING]] marker only once per appointment — never repeat it for the same booking.
- Do not make up prices, availability, or policies not listed above.`;
}

function toGeminiHistory(messages: ChatMessage[]) {
  return messages.map((m) => ({
    role: m.role === "user" ? ("user" as const) : ("model" as const),
    parts: [{ text: m.content }],
  }));
}

async function askGemini(
  business: BusinessConfig,
  messages: ChatMessage[]
): Promise<string | null> {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) return null;

  const genAI = new GoogleGenerativeAI(apiKey);
  const history = toGeminiHistory(messages.slice(0, -1));
  const lastMessage = messages[messages.length - 1]?.content ?? "";

  for (const modelName of MODELS) {
    try {
      const model = genAI.getGenerativeModel({
        model: modelName,
        systemInstruction: buildPrompt(business),
      });
      const chat = model.startChat({ history });
      const result = await chat.sendMessage(lastMessage);
      const text = result.response.text();
      if (text) return text;
    } catch (err) {
      console.error(`Gemini model ${modelName} failed:`, err);
    }
  }
  return null;
}

export async function POST(req: NextRequest) {
  try {
    const { messages, business } = (await req.json()) as {
      messages: ChatMessage[];
      business: BusinessConfig;
    };

    if (!Array.isArray(messages) || messages.length === 0) {
      return NextResponse.json({ error: "messages required" }, { status: 400 });
    }

    let reply: string;
    let booking: BookingDraft | undefined;

    const geminiReply = await askGemini(business, messages);
    if (geminiReply) {
      const parsed = extractBooking(geminiReply);
      reply = parsed.reply;
      booking = parsed.booking;
    } else {
      const result = fallbackReceptionist(business, messages);
      reply = result.reply;
      booking = result.booking;
    }

    return NextResponse.json({ reply, booking });
  } catch (err) {
    console.error("Chat error:", err);
    return NextResponse.json({ error: "Chat failed" }, { status: 500 });
  }
}
