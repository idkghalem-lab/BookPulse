"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { PLAN } from "@/lib/types";
import type { Subscription, SubscriptionStatus } from "@/lib/types";

interface MeResponse {
  user: { id: string; email: string } | null;
  business: { slug: string; name: string } | null;
}

interface BillingResponse {
  plan: typeof PLAN;
  subscription: Subscription | null;
  trialDaysLeft: number | null;
  stripeEnabled: boolean;
}

const STATUS_LABEL: Record<SubscriptionStatus, string> = {
  trialing: "Free trial",
  active: "Active",
  past_due: "Payment failed",
  canceled: "Canceled",
};

const FEATURES = [
  "24/7 AI receptionist that answers and books appointments",
  "Your own branded booking page at bookpulse.app/book/you",
  "Embeddable chat widget for your website",
  "Private dashboard with all captured leads",
  "Unlimited bookings & services",
];

export default function PaymentClient() {
  const [params, setParams] = useState<URLSearchParams | null>(null);
  const [me, setMe] = useState<MeResponse | null>(null);
  const [billing, setBilling] = useState<BillingResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState<"trial" | "checkout" | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const kickoff = setTimeout(() => {
      setParams(new URLSearchParams(window.location.search));
    }, 0);
    (async () => {
      try {
        const meRes = await fetch("/api/me", { cache: "no-store" });
        if (!meRes.ok) {
          setMe({ user: null, business: null });
          return;
        }
        const meData = (await meRes.json()) as MeResponse;
        setMe(meData);
        const bRes = await fetch("/api/billing", { cache: "no-store" });
        if (bRes.ok) setBilling((await bRes.json()) as BillingResponse);
      } catch {
        setError("Could not load billing info.");
      } finally {
        setLoading(false);
      }
    })();
    return () => clearTimeout(kickoff);
  }, []);

  async function startTrial() {
    setBusy("trial");
    setError(null);
    try {
      const res = await fetch("/api/billing/trial", { method: "POST" });
      const data = (await res.json()) as { subscription?: Subscription; error?: string };
      if (!res.ok) {
        setError(data.error ?? "Could not start trial");
        return;
      }
      const bRes = await fetch("/api/billing", { cache: "no-store" });
      if (bRes.ok) setBilling((await bRes.json()) as BillingResponse);
    } finally {
      setBusy(null);
    }
  }

  async function checkout() {
    setBusy("checkout");
    setError(null);
    try {
      const res = await fetch("/api/billing/checkout", { method: "POST" });
      const data = (await res.json()) as { url?: string; error?: string };
      if (data.url) {
        window.location.href = data.url;
        return;
      }
      setError(
        data.error ??
          "Payments are not configured on this deployment yet. Your free trial keeps working in the meantime."
      );
    } catch {
      setError("Could not start checkout. Please try again.");
    } finally {
      setBusy(null);
    }
  }

  const sub = billing?.subscription ?? null;
  // eslint-disable-next-line react-hooks/purity -- trial state is stable within a page view
  const now = Date.now();
  const trialActive =
    sub?.status === "trialing" &&
    sub.trialEndsAt &&
    new Date(sub.trialEndsAt).getTime() > now;
  const expired =
    sub?.status === "trialing" &&
    sub.trialEndsAt &&
    new Date(sub.trialEndsAt).getTime() <= now;
  const paid = sub?.status === "active";

  return (
    <div className="mx-auto w-full max-w-2xl px-4 py-12 sm:px-6">
      <div className="text-center">
        <h1 className="text-3xl font-bold tracking-tight text-slate-900">
          Simple pricing for your AI receptionist
        </h1>
        <p className="mt-2 text-sm text-slate-500">
          Start with a {PLAN.trialDays}-day free trial. No credit card required.
        </p>
      </div>

      {params?.get("success") === "1" && (
        <div className="mt-6 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
          Payment received — your subscription is being activated. It may take
          a few seconds to reflect on your dashboard.
        </div>
      )}
      {params?.get("canceled") === "1" && (
        <div className="mt-6 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">
          Checkout was canceled — no charge was made.
        </div>
      )}

      {loading ? (
        <div className="mt-10 h-64 animate-pulse rounded-2xl bg-slate-100" />
      ) : !me?.user ? (
        <div className="mt-10 rounded-2xl border border-slate-200 bg-white p-8 text-center shadow-sm">
          <h2 className="text-lg font-semibold text-slate-900">
            Log in to manage billing
          </h2>
          <p className="mt-1 text-sm text-slate-500">
            You need a free account to start your trial.
          </p>
          <div className="mt-5 flex justify-center gap-3">
            <Link
              href="/login"
              className="rounded-lg border border-slate-200 px-5 py-2.5 text-sm font-semibold text-slate-700 transition hover:bg-slate-50"
            >
              Log in
            </Link>
            <Link
              href="/signup"
              className="rounded-lg bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-blue-700"
            >
              Create free account
            </Link>
          </div>
        </div>
      ) : (
        <div className="mt-10 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
          <div className="border-b border-slate-100 bg-slate-50 px-6 py-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wide text-blue-600">
                  BookPulse {PLAN.name}
                </p>
                <p className="mt-1 text-3xl font-bold text-slate-900">
                  ${PLAN.priceMonthly}
                  <span className="text-base font-medium text-slate-500">
                    {" "}
                    / month
                  </span>
                </p>
              </div>
              {sub && (
                <span
                  className={`rounded-full px-3 py-1 text-xs font-semibold ${
                    paid
                      ? "bg-emerald-50 text-emerald-700"
                      : trialActive
                        ? "bg-blue-50 text-blue-700"
                        : "bg-amber-50 text-amber-700"
                  }`}
                >
                  {STATUS_LABEL[sub.status]}
                  {trialActive && billing?.trialDaysLeft != null
                    ? ` — ${billing.trialDaysLeft} day${billing.trialDaysLeft === 1 ? "" : "s"} left`
                    : ""}
                </span>
              )}
            </div>
          </div>

          <div className="px-6 py-5">
            <ul className="space-y-2.5">
              {FEATURES.map((f) => (
                <li key={f} className="flex items-start gap-2.5 text-sm text-slate-600">
                  <svg className="mt-0.5 h-4 w-4 shrink-0 text-emerald-500" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M20 6 9 17l-5-5" />
                  </svg>
                  {f}
                </li>
              ))}
            </ul>

            {sub?.status === "trialing" && sub.trialEndsAt && (
              <p className="mt-4 rounded-lg bg-slate-50 px-4 py-2.5 text-xs text-slate-500">
                {trialActive
                  ? `Your free trial ends ${new Date(sub.trialEndsAt).toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric" })}.`
                  : expired
                    ? "Your free trial has ended. Subscribe to keep your AI receptionist and booking page live."
                    : ""}
              </p>
            )}

            {error && <p className="mt-4 text-sm font-medium text-red-600">{error}</p>}

            <div className="mt-5 flex flex-col gap-3 sm:flex-row">
              {!paid && (
                <button
                  onClick={checkout}
                  disabled={busy !== null}
                  className="flex-1 rounded-lg bg-blue-600 px-4 py-3 text-sm font-semibold text-white transition hover:bg-blue-700 disabled:opacity-60"
                >
                  {busy === "checkout"
                    ? "Redirecting…"
                    : expired || sub?.status === "past_due" || sub?.status === "canceled"
                      ? `Subscribe — $${PLAN.priceMonthly}/mo`
                      : `Start ${PLAN.trialDays}-day free trial`}
                </button>
              )}
              {paid && (
                <div className="flex-1 rounded-lg bg-emerald-50 px-4 py-3 text-center text-sm font-medium text-emerald-700">
                  You&apos;re all set — Pro is active.
                </div>
              )}
            </div>

            {!paid && !expired && trialActive && (
              <button
                onClick={checkout}
                disabled={busy !== null}
                className="mt-3 w-full text-center text-sm font-medium text-blue-600 hover:underline disabled:opacity-60"
              >
                Skip the trial — subscribe now (${PLAN.priceMonthly}/mo)
              </button>
            )}

            {!sub && (
              <button
                onClick={startTrial}
                disabled={busy !== null}
                className="mt-3 w-full rounded-lg border border-slate-200 px-4 py-2.5 text-sm font-semibold text-slate-700 transition hover:bg-slate-50 disabled:opacity-60"
              >
                {busy === "trial" ? "Starting…" : `Start ${PLAN.trialDays}-day free trial`}
              </button>
            )}
          </div>
        </div>
      )}

      <p className="mt-6 text-center text-xs text-slate-400">
        Cancel anytime. Your booking page and AI receptionist stay online during
        your trial.
      </p>
    </div>
  );
}
