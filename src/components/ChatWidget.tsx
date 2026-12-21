"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import type { BusinessConfig, ChatMessage } from "@/lib/types";

interface Props {
  business: BusinessConfig;
  businessSlug?: string;
  compact?: boolean;
  heightClass?: string;
  ownerView?: boolean;
}

interface BookingResult {
  id: string;
  customerName: string;
}

export default function ChatWidget({
  business,
  businessSlug = "demo",
  compact = false,
  heightClass = "h-[560px]",
  ownerView = false,
}: Props) {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [bookings, setBookings] = useState<BookingResult[]>([]);
  const scrollRef = useRef<HTMLDivElement>(null);
  const greeted = useRef(false);
  const lastBookingKey = useRef("");

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight });
  }, [messages, loading]);

  useEffect(() => {
    if (greeted.current) return;
    greeted.current = true;
    setMessages([
      {
        role: "assistant",
        content: `Hi! I'm the AI receptionist for ${business.name}. How can I help you today?`,
      },
    ]);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function send(text?: string) {
    const content = (text ?? input).trim();
    if (!content || loading) return;
    setInput("");

    const nextMessages: ChatMessage[] = [
      ...messages,
      { role: "user", content },
    ];
    setMessages(nextMessages);
    setLoading(true);

    try {
      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ messages: nextMessages, business }),
      });
      const data = (await res.json()) as {
        reply?: string;
        booking?: {
          customerName: string;
          phone: string;
          service: string;
          preferredDateTime: string;
        };
        error?: string;
      };

      const reply = data.reply ?? "Sorry, something went wrong. Please try again.";
      setMessages((prev) => [...prev, { role: "assistant", content: reply }]);

      if (data.booking) {
        const key = JSON.stringify(data.booking);
        if (key === lastBookingKey.current) return;
        lastBookingKey.current = key;
        const bres = await fetch("/api/bookings", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ ...data.booking, businessSlug }),
        });
        const bdata = (await bres.json()) as {
          booking?: BookingResult;
          error?: string;
        };
        if (bdata.booking) {
          setBookings((prev) => [...prev, bdata.booking as BookingResult]);
          setMessages((prev) => [
            ...prev,
            {
              role: "assistant",
              content: `Appointment confirmed! Your booking reference is ${bdata.booking!.id}. Our team will reach out shortly. You can view all bookings on the dashboard.`,
            },
          ]);
        }
      }
    } catch {
      setMessages((prev) => [
        ...prev,
        {
          role: "assistant",
          content: "Sorry, I hit a snag. Please try again in a moment.",
        },
      ]);
    } finally {
      setLoading(false);
    }
  }

  const suggestions = compact
    ? []
    : [
        "What services do you offer?",
        "How much does drain cleaning cost?",
        "What are your hours?",
        "I need to book an appointment",
      ];

  return (
    <div className="flex h-full flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
      {/* Header */}
      <div className="flex items-center gap-3 border-b border-slate-100 bg-slate-50 px-4 py-3">
        <div className="flex h-10 w-10 items-center justify-center rounded-full bg-blue-600 text-sm font-bold text-white">
          {business.name.slice(0, 2).toUpperCase()}
        </div>
        <div className="min-w-0">
          <p className="truncate text-sm font-semibold text-slate-900">
            {business.name}
          </p>
          <p className="flex items-center gap-1.5 text-xs text-emerald-600">
            <span className="inline-block h-2 w-2 rounded-full bg-emerald-500" />
            AI Receptionist · Online
          </p>
        </div>
      </div>

      {/* Messages */}
      <div ref={scrollRef} className={`flex-1 ${heightClass} space-y-3 overflow-y-auto px-4 py-4`}>
        {messages.map((m, i) => (
          <div
            key={i}
            className={`flex ${m.role === "user" ? "justify-end" : "justify-start"}`}
          >
            <div
              className={`max-w-[80%] whitespace-pre-wrap break-words rounded-2xl px-4 py-2.5 text-sm leading-relaxed [overflow-wrap:anywhere] ${
                m.role === "user"
                  ? "rounded-br-md bg-blue-600 text-white"
                  : "rounded-bl-md bg-slate-100 text-slate-800"
              }`}
            >
              {m.content}
            </div>
          </div>
        ))}
        {loading && (
          <div className="flex justify-start">
            <div className="flex items-center gap-1 rounded-2xl rounded-bl-md bg-slate-100 px-4 py-3">
              <span className="h-2 w-2 animate-bounce rounded-full bg-slate-400 [animation-delay:0ms]" />
              <span className="h-2 w-2 animate-bounce rounded-full bg-slate-400 [animation-delay:150ms]" />
              <span className="h-2 w-2 animate-bounce rounded-full bg-slate-400 [animation-delay:300ms]" />
            </div>
          </div>
        )}
        {ownerView && bookings.length > 0 && (
          <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs text-emerald-800">
            {bookings.length} appointment{bookings.length > 1 ? "s" : ""} booked this
            session — view them on the{" "}
            <Link href="/dashboard" className="font-semibold underline">
              dashboard
            </Link>
            .
          </div>
        )}
      </div>

      {/* Suggestions */}
      {suggestions.length > 0 && messages.length <= 2 && (
        <div className="flex flex-wrap gap-2 px-4 pb-2">
          {suggestions.map((s) => (
            <button
              key={s}
              onClick={() => send(s)}
              disabled={loading}
              className="rounded-full border border-slate-200 bg-white px-3 py-1.5 text-xs text-slate-600 transition hover:border-blue-300 hover:text-blue-600 disabled:opacity-50"
            >
              {s}
            </button>
          ))}
        </div>
      )}

      {/* Input */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          send();
        }}
        className="flex items-center gap-2 border-t border-slate-100 p-3"
      >
        <input
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="Type your message…"
          className="flex-1 rounded-full border border-slate-200 bg-slate-50 px-4 py-2.5 text-sm outline-none transition focus:border-blue-400 focus:bg-white focus:ring-2 focus:ring-blue-100"
        />
        <button
          type="submit"
          disabled={loading || !input.trim()}
          className="flex h-10 w-10 items-center justify-center rounded-full bg-blue-600 text-white transition hover:bg-blue-700 disabled:opacity-40"
          aria-label="Send"
        >
          <svg
            className="h-4 w-4"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <path d="m22 2-7 20-4-9-9-4Z" />
            <path d="M22 2 11 13" />
          </svg>
        </button>
      </form>
    </div>
  );
}
