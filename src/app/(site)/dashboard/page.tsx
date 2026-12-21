"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import CopyBookingLink from "@/components/CopyBookingLink";
import type { Booking } from "@/lib/types";

function formatDate(iso: string) {
  return new Date(iso).toLocaleString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}

export default function DashboardPage() {
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [loading, setLoading] = useState(true);
  const [showEmbed, setShowEmbed] = useState(false);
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

  async function toggleStatus(b: Booking) {
    const status = b.status === "new" ? "confirmed" : "new";
    setBookings((prev) =>
      prev.map((x) => (x.id === b.id ? { ...x, status } : x))
    );
    await fetch("/api/bookings", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: b.id, status }),
    });
  }

  const iframeSnippet = `<iframe
  src="${origin}/widget"
  width="380"
  height="600"
  style="border:0;border-radius:16px;box-shadow:0 8px 30px rgba(0,0,0,.12);position:fixed;bottom:20px;right:20px;z-index:9999"
  title="AI Receptionist"
></iframe>`;

  const scriptSnippet = `<script src="${origin}/widget.js" data-bookpulse-url="${origin}/widget"><\/script>`;

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
      <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Appointments Dashboard
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            {bookings.length} lead{bookings.length === 1 ? "" : "s"} captured by your
            AI receptionist
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <CopyBookingLink />
          <button
            onClick={load}
            className="rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 transition hover:bg-slate-50"
          >
            Refresh
          </button>
          <button
            onClick={() => setShowEmbed(true)}
            className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-blue-700"
          >
            Embed Widget
          </button>
        </div>
      </div>

      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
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
                      Book an appointment in the{" "}
                      <Link href="/" className="text-blue-600 hover:underline">
                        live demo
                      </Link>{" "}
                      to see it here.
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
                        onClick={() => toggleStatus(b)}
                        className={`rounded-full px-3 py-1 text-xs font-semibold transition ${
                          b.status === "confirmed"
                            ? "bg-emerald-50 text-emerald-700 hover:bg-emerald-100"
                            : "bg-amber-50 text-amber-700 hover:bg-amber-100"
                        }`}
                        title="Click to toggle status"
                      >
                        {b.status === "confirmed" ? "Confirmed" : "New"}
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

      {/* Embed modal */}
      {showEmbed && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4"
          onClick={() => setShowEmbed(false)}
        >
          <div
            className="w-full max-w-2xl rounded-2xl bg-white p-6 shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-lg font-semibold text-slate-900">
                Embed the AI Receptionist
              </h2>
              <button
                onClick={() => setShowEmbed(false)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
                aria-label="Close"
              >
                <svg className="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
                  <path d="M18 6 6 18M6 6l12 12" />
                </svg>
              </button>
            </div>

            <p className="mb-4 text-sm text-slate-500">
              Paste one of these snippets before the closing{" "}
              <code className="rounded bg-slate-100 px-1.5 py-0.5 text-xs">&lt;/body&gt;</code>{" "}
              tag on your website. The chat widget will appear in the bottom-right
              corner and use the business info from your setup.
            </p>

            <div className="space-y-4">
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
