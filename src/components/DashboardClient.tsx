"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import BusinessSetupForm from "@/components/BusinessSetupForm";
import CopyBookingLink from "@/components/CopyBookingLink";
import type {
  Booking,
  BusinessConfig,
  BusinessRecord,
  Subscription,
} from "@/lib/types";

type Tab = "appointments" | "settings" | "share";

const STATUS_ORDER: Booking["status"][] = ["new", "confirmed", "completed"];

const STATUS_STYLE: Record<Booking["status"], string> = {
  new: "bg-amber-50 text-amber-700 hover:bg-amber-100",
  confirmed: "bg-blue-50 text-blue-700 hover:bg-blue-100",
  completed: "bg-emerald-50 text-emerald-700 hover:bg-emerald-100",
};

function formatDate(iso: string) {
  return new Date(iso).toLocaleString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}

export default function DashboardClient({
  business: initialBusiness,
  email,
  subscription,
}: {
  business: BusinessRecord;
  email: string;
  subscription: Subscription | null;
}) {
  const router = useRouter();
  const [tab, setTab] = useState<Tab>("appointments");
  const [business, setBusiness] = useState<BusinessRecord>(initialBusiness);
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [loading, setLoading] = useState(true);
  const [origin] = useState(() =>
    typeof window === "undefined" ? "" : window.location.origin
  );

  const load = useCallback(async () => {
    try {
      const res = await fetch("/api/bookings", { cache: "no-store" });
      const data = (await res.json()) as { bookings?: Booking[] };
      setBookings(data.bookings ?? []);
    } catch {
      // keep existing
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const kickoff = setTimeout(() => void load(), 0);
    const t = setInterval(load, 10000);
    return () => {
      clearTimeout(kickoff);
      clearInterval(t);
    };
  }, [load]);

  async function cycleStatus(b: Booking) {
    const next =
      STATUS_ORDER[(STATUS_ORDER.indexOf(b.status) + 1) % STATUS_ORDER.length];
    setBookings((prev) =>
      prev.map((x) => (x.id === b.id ? { ...x, status: next } : x))
    );
    await fetch("/api/bookings", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: b.id, status: next }),
    });
  }

  async function logout() {
    await fetch("/api/logout", { method: "POST" });
    router.push("/");
    router.refresh();
  }

  function updateBusinessConfig(config: BusinessConfig) {
    setBusiness((b) => ({ ...b, ...config }));
  }

  const bookingUrl = `${origin}/book/${business.slug}`;
  const scriptSnippet = `<script src="${origin}/widget.js" data-bookpulse-slug="${business.slug}"><\/script>`;
  const iframeSnippet = `<iframe
  src="${origin}/widget?slug=${business.slug}"
  width="380"
  height="600"
  style="border:0;border-radius:16px;box-shadow:0 8px 30px rgba(0,0,0,.12);position:fixed;bottom:20px;right:20px;z-index:9999"
  title="AI Receptionist"
></iframe>`;

  // eslint-disable-next-line react-hooks/purity -- trial countdown is stable within a page view
  const now = Date.now();
  const trialDaysLeft =
    subscription?.status === "trialing" && subscription.trialEndsAt
      ? Math.max(
          0,
          Math.ceil(
            (new Date(subscription.trialEndsAt).getTime() - now) /
              (24 * 60 * 60 * 1000)
          )
        )
      : null;

  const tabs: { id: Tab; label: string }[] = [
    { id: "appointments", label: "Appointments" },
    { id: "settings", label: "AI Settings" },
    { id: "share", label: "Share & Embed" },
  ];

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
      <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            {business.name || "Dashboard"}
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            {email} · {bookings.length} appointment
            {bookings.length === 1 ? "" : "s"} captured by your AI receptionist
          </p>
        </div>
        <button
          onClick={logout}
          className="rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 transition hover:bg-slate-50"
        >
          Log out
        </button>
      </div>

      {subscription?.status === "trialing" && trialDaysLeft !== null && (
        <div className="mb-6 flex flex-col items-start justify-between gap-3 rounded-xl border border-blue-200 bg-blue-50 px-4 py-3 sm:flex-row sm:items-center">
          <p className="text-sm text-blue-800">
            <span className="font-semibold">Free trial:</span>{" "}
            {trialDaysLeft} day{trialDaysLeft === 1 ? "" : "s"} left
            {subscription.trialEndsAt &&
              ` (ends ${new Date(subscription.trialEndsAt).toLocaleDateString("en-US", { month: "short", day: "numeric" })})`}
            {" — "}subscribe to keep your AI receptionist running.
          </p>
          <a
            href="/payment"
            className="shrink-0 rounded-lg bg-blue-600 px-4 py-2 text-xs font-semibold text-white transition hover:bg-blue-700"
          >
            View plans
          </a>
        </div>
      )}
      {subscription?.status === "active" && (
        <div className="mb-6 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
          <span className="font-semibold">Pro plan active.</span> Manage billing
          on the{" "}
          <a href="/payment" className="font-medium underline">
            payment page
          </a>
          .
        </div>
      )}

      {/* Tabs */}
      <div className="mb-6 flex gap-1 overflow-x-auto rounded-xl border border-slate-200 bg-slate-100 p-1">
        {tabs.map((t) => (
          <button
            key={t.id}
            onClick={() => setTab(t.id)}
            className={`whitespace-nowrap rounded-lg px-4 py-2.5 text-sm font-semibold transition ${
              tab === t.id
                ? "bg-white text-slate-900 shadow-sm"
                : "text-slate-500 hover:text-slate-700"
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {tab === "appointments" && (
        <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
          <div className="flex items-center justify-between border-b border-slate-100 px-5 py-3.5">
            <p className="text-sm font-medium text-slate-600">
              Appointments for <span className="font-semibold text-slate-900">{business.name}</span>
            </p>
            <button
              onClick={load}
              className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-600 transition hover:bg-slate-50"
            >
              Refresh
            </button>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[720px] text-left text-sm">
              <thead>
                <tr className="border-b border-slate-100 bg-slate-50 text-xs font-semibold uppercase tracking-wide text-slate-500">
                  <th className="px-5 py-3.5">Customer</th>
                  <th className="px-5 py-3.5">Phone</th>
                  <th className="px-5 py-3.5">Service</th>
                  <th className="px-5 py-3.5">Preferred Date/Time</th>
                  <th className="px-5 py-3.5">Status</th>
                  <th className="px-5 py-3.5">Created</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {loading ? (
                  <tr>
                    <td colSpan={6} className="px-5 py-10 text-center text-slate-400">
                      Loading bookings…
                    </td>
                  </tr>
                ) : bookings.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="px-5 py-12 text-center">
                      <p className="font-medium text-slate-500">No bookings yet</p>
                      <p className="mt-1 text-sm text-slate-400">
                        Share your booking link from the{" "}
                        <button
                          onClick={() => setTab("share")}
                          className="text-blue-600 hover:underline"
                        >
                          Share &amp; Embed
                        </button>{" "}
                        tab to start capturing appointments.
                      </p>
                    </td>
                  </tr>
                ) : (
                  bookings.map((b) => (
                    <tr key={b.id} className="transition hover:bg-slate-50/60">
                      <td className="px-5 py-4">
                        <p className="font-medium text-slate-900">{b.customerName}</p>
                        <p className="text-xs text-slate-400">{b.id}</p>
                      </td>
                      <td className="px-5 py-4 text-slate-600">{b.phone}</td>
                      <td className="px-5 py-4 text-slate-600">{b.service}</td>
                      <td className="px-5 py-4 text-slate-600">{b.preferredDateTime}</td>
                      <td className="px-5 py-4">
                        <button
                          onClick={() => cycleStatus(b)}
                          className={`rounded-full px-3 py-1 text-xs font-semibold capitalize transition ${STATUS_STYLE[b.status]}`}
                          title="Click to cycle status"
                        >
                          {b.status}
                        </button>
                      </td>
                      <td className="px-5 py-4 text-slate-500">{formatDate(b.createdAt)}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === "settings" && (
        <div className="max-w-3xl rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
          <div className="mb-5">
            <h2 className="text-base font-semibold text-slate-900">
              AI Receptionist Settings
            </h2>
            <p className="text-xs text-slate-400">
              These details power your AI receptionist and appear on your public booking page.
            </p>
          </div>
          <BusinessSetupForm initial={business} onUpdate={updateBusinessConfig} />
        </div>
      )}

      {tab === "share" && (
        <div className="max-w-3xl space-y-6">
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
            <h2 className="text-base font-semibold text-slate-900">
              Your Customer Booking Link
            </h2>
            <p className="mt-1 text-sm text-slate-500">
              Share this on Google Maps, Instagram, Facebook, or your website.
              Customers can chat with your AI receptionist or book directly.
            </p>
            <div className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-center">
              <code className="min-w-0 flex-1 truncate rounded-lg border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-700">
                {bookingUrl}
              </code>
              <CopyBookingLink slug={business.slug} label="Copy Link" />
            </div>
            <a
              href={`/book/${business.slug}`}
              target="_blank"
              rel="noreferrer"
              className="mt-3 inline-block text-sm font-medium text-blue-600 hover:underline"
            >
              Preview your booking page →
            </a>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
            <h2 className="text-base font-semibold text-slate-900">
              Embed on Your Website
            </h2>
            <p className="mt-1 text-sm text-slate-500">
              Paste one snippet before the closing{" "}
              <code className="rounded bg-slate-100 px-1.5 py-0.5 text-xs">&lt;/body&gt;</code>{" "}
              tag to add the chat widget to your site.
            </p>
            <div className="mt-4 space-y-4">
              <div>
                <p className="mb-1.5 text-xs font-semibold uppercase tracking-wide text-slate-500">
                  Option 1 — Script tag (recommended)
                </p>
                <pre className="overflow-x-auto rounded-lg bg-slate-900 p-3.5 text-xs leading-relaxed text-slate-200">
                  {scriptSnippet}
                </pre>
                <CopyButton text={scriptSnippet} />
              </div>
              <div>
                <p className="mb-1.5 text-xs font-semibold uppercase tracking-wide text-slate-500">
                  Option 2 — Iframe
                </p>
                <pre className="overflow-x-auto rounded-lg bg-slate-900 p-3.5 text-xs leading-relaxed text-slate-200">
                  {iframeSnippet}
                </pre>
                <CopyButton text={iframeSnippet} />
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function CopyButton({ text }: { text: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <button
      onClick={async () => {
        await navigator.clipboard.writeText(text);
        setCopied(true);
        setTimeout(() => setCopied(false), 1500);
      }}
      className="mt-2 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-600 transition hover:bg-slate-50"
    >
      {copied ? "Copied!" : "Copy snippet"}
    </button>
  );
}
