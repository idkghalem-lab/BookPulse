"use client";

import { useState } from "react";
import ChatWidget from "@/components/ChatWidget";
import type { BusinessConfig } from "@/lib/types";

type Mode = "chat" | "form";

interface BookingResult {
  id: string;
}

export default function BookingPage({
  business,
  businessSlug,
}: {
  business: BusinessConfig;
  businessSlug: string;
}) {
  const [mode, setMode] = useState<Mode>("chat");

  return (
    <div className="mx-auto w-full max-w-2xl px-4 py-8 sm:px-6">
      {/* Business summary */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
          <div className="min-w-0">
            <p className="text-xs font-semibold uppercase tracking-wide text-blue-600">
              {business.type}
            </p>
            <h1 className="mt-1 text-2xl font-bold tracking-tight text-slate-900">
              {business.name}
            </h1>
            <div className="mt-2 space-y-1 text-sm text-slate-500">
              <p className="flex items-start gap-2">
                <svg className="mt-0.5 h-4 w-4 shrink-0 text-slate-400" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <circle cx="12" cy="12" r="10" />
                  <path d="M12 6v6l4 2" />
                </svg>
                {business.hours}
              </p>
              <p className="flex items-start gap-2">
                <svg className="mt-0.5 h-4 w-4 shrink-0 text-slate-400" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72c.13.96.36 1.9.7 2.81a2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45c.91.34 1.85.57 2.81.7A2 2 0 0 1 22 16.92z" />
                </svg>
                {business.phone}
              </p>
              <p className="flex items-start gap-2">
                <svg className="mt-0.5 h-4 w-4 shrink-0 text-slate-400" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0Z" />
                  <circle cx="12" cy="10" r="3" />
                </svg>
                {business.address}
              </p>
            </div>
          </div>
        </div>

        <div className="mt-4 border-t border-slate-100 pt-4">
          <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-500">
            Services &amp; Pricing
          </p>
          <ul className="grid grid-cols-1 gap-x-6 gap-y-1.5 sm:grid-cols-2">
            {business.services.map((s) => (
              <li
                key={s.name}
                className="flex items-baseline justify-between gap-3 text-sm"
              >
                <span className="text-slate-700">{s.name}</span>
                <span className="shrink-0 font-medium text-slate-900">
                  {s.price}
                </span>
              </li>
            ))}
          </ul>
        </div>
      </div>

      {/* Mode toggle */}
      <div className="mt-6 grid grid-cols-2 gap-1 rounded-xl border border-slate-200 bg-slate-100 p-1">
        <button
          type="button"
          onClick={() => setMode("chat")}
          className={`rounded-lg px-3 py-2.5 text-sm font-semibold transition ${
            mode === "chat"
              ? "bg-white text-slate-900 shadow-sm"
              : "text-slate-500 hover:text-slate-700"
          }`}
        >
          Chat with AI
        </button>
        <button
          type="button"
          onClick={() => setMode("form")}
          className={`rounded-lg px-3 py-2.5 text-sm font-semibold transition ${
            mode === "form"
              ? "bg-white text-slate-900 shadow-sm"
              : "text-slate-500 hover:text-slate-700"
          }`}
        >
          Book Directly
        </button>
      </div>

      {/* Booking area */}
      <div className="mt-4">
        {mode === "chat" ? (
          <div className="rounded-2xl border border-slate-200 bg-slate-50 p-3 shadow-sm sm:p-4">
            <ChatWidget
              business={business}
              businessSlug={businessSlug}
              heightClass="h-[480px] sm:h-[520px]"
            />
          </div>
        ) : (
          <DirectBookingForm business={business} businessSlug={businessSlug} />
        )}
      </div>
    </div>
  );
}

function DirectBookingForm({
  business,
  businessSlug,
}: {
  business: BusinessConfig;
  businessSlug: string;
}) {
  const [form, setForm] = useState({
    customerName: "",
    phone: "",
    service: business.services[0]?.name ?? "",
    preferredDateTime: "",
  });
  const [submitting, setSubmitting] = useState(false);
  const [result, setResult] = useState<BookingResult | null>(null);
  const [error, setError] = useState<string | null>(null);

  const inputCls =
    "w-full rounded-lg border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 outline-none transition focus:border-blue-400 focus:ring-2 focus:ring-blue-100";
  const labelCls =
    "mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-500";

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (submitting) return;
    setSubmitting(true);
    setError(null);

    let preferredDateTime = form.preferredDateTime;
    if (preferredDateTime) {
      const d = new Date(preferredDateTime);
      if (!Number.isNaN(d.getTime())) {
        preferredDateTime = d.toLocaleString("en-US", {
          weekday: "short",
          month: "short",
          day: "numeric",
          year: "numeric",
          hour: "numeric",
          minute: "2-digit",
        });
      }
    }

    try {
      const res = await fetch("/api/bookings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          businessSlug,
          customerName: form.customerName.trim(),
          phone: form.phone.trim(),
          service: form.service,
          preferredDateTime: preferredDateTime || "As soon as possible",
        }),
      });
      const data = (await res.json()) as {
        booking?: BookingResult;
        error?: string;
      };
      if (!res.ok || !data.booking) {
        setError(data.error ?? "Something went wrong. Please try again.");
        return;
      }
      setResult(data.booking);
    } catch {
      setError("Something went wrong. Please try again.");
    } finally {
      setSubmitting(false);
    }
  }

  if (result) {
    return (
      <div className="rounded-2xl border border-emerald-200 bg-emerald-50 p-6 text-center shadow-sm">
        <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-emerald-100 text-emerald-600">
          <svg className="h-6 w-6" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M20 6 9 17l-5-5" />
          </svg>
        </div>
        <h2 className="text-lg font-semibold text-emerald-900">
          Request received!
        </h2>
        <p className="mt-1 text-sm text-emerald-700">
          Your booking reference is{" "}
          <span className="font-mono font-semibold">{result.id}</span>.{" "}
          {business.name} will reach out to confirm.
        </p>
        <button
          type="button"
          onClick={() => {
            setResult(null);
            setForm({ customerName: "", phone: "", service: business.services[0]?.name ?? "", preferredDateTime: "" });
          }}
          className="mt-4 rounded-lg border border-emerald-300 bg-white px-4 py-2 text-sm font-medium text-emerald-700 transition hover:bg-emerald-100"
        >
          Book another appointment
        </button>
      </div>
    );
  }

  return (
    <form
      onSubmit={submit}
      className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6"
    >
      <h2 className="text-base font-semibold text-slate-900">Book an appointment</h2>
      <p className="mt-1 text-sm text-slate-500">
        Takes about 10 seconds — we&apos;ll confirm by phone.
      </p>

      <div className="mt-4 space-y-4">
        <div>
          <label className={labelCls} htmlFor="bk-name">Your Name</label>
          <input
            id="bk-name"
            className={inputCls}
            value={form.customerName}
            onChange={(e) => setForm({ ...form, customerName: e.target.value })}
            placeholder="Jane Smith"
            required
          />
        </div>
        <div>
          <label className={labelCls} htmlFor="bk-phone">Phone Number</label>
          <input
            id="bk-phone"
            className={inputCls}
            type="tel"
            value={form.phone}
            onChange={(e) => setForm({ ...form, phone: e.target.value })}
            placeholder="(512) 555-0100"
            required
          />
        </div>
        <div>
          <label className={labelCls} htmlFor="bk-service">Service</label>
          <select
            id="bk-service"
            className={inputCls}
            value={form.service}
            onChange={(e) => setForm({ ...form, service: e.target.value })}
            required
          >
            {business.services.map((s) => (
              <option key={s.name} value={s.name}>
                {s.name} — {s.price}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className={labelCls} htmlFor="bk-when">Preferred Date &amp; Time</label>
          <input
            id="bk-when"
            className={inputCls}
            type="datetime-local"
            value={form.preferredDateTime}
            onChange={(e) =>
              setForm({ ...form, preferredDateTime: e.target.value })
            }
          />
          <p className="mt-1 text-xs text-slate-400">
            Optional — leave blank for &quot;as soon as possible&quot;.
          </p>
        </div>
      </div>

      {error && (
        <p className="mt-3 text-sm font-medium text-red-600">{error}</p>
      )}

      <button
        type="submit"
        disabled={submitting}
        className="mt-5 w-full rounded-lg bg-blue-600 px-4 py-3 text-sm font-semibold text-white transition hover:bg-blue-700 disabled:opacity-60"
      >
        {submitting ? "Booking…" : "Request Appointment"}
      </button>
    </form>
  );
}
