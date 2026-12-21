"use client";

import { useState } from "react";
import Link from "next/link";
import BusinessSetupForm from "@/components/BusinessSetupForm";
import ChatWidget from "@/components/ChatWidget";
import { SAMPLE_BUSINESS } from "@/lib/types";
import type { BusinessConfig } from "@/lib/types";

export default function DemoPage() {
  const [business, setBusiness] = useState<BusinessConfig>(SAMPLE_BUSINESS);
  const [chatKey, setChatKey] = useState(0);

  function update(b: BusinessConfig) {
    setBusiness(b);
    setChatKey((k) => k + 1); // reset chat so the agent greets with new info
  }

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
      <div className="mb-8">
        <h1 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
          Live AI Receptionist Demo
        </h1>
        <p className="mt-2 max-w-2xl text-sm text-slate-500">
          Configure the business on the left, then chat with the AI receptionist
          on the right as a customer would. Try booking an appointment — it
          will appear on the{" "}
          <Link href="/dashboard" className="font-medium text-blue-600 hover:underline">
            dashboard
          </Link>
          .
        </p>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-5">
        {/* Business setup */}
        <div className="min-w-0 lg:col-span-2">
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
            <div className="mb-5 flex items-center gap-3">
              <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-blue-50 text-blue-600">
                <svg className="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M3 21h18" />
                  <path d="M5 21V7l7-4 7 4v14" />
                  <path d="M9 21v-6h6v6" />
                </svg>
              </div>
              <div>
                <h2 className="text-base font-semibold text-slate-900">
                  Business Setup
                </h2>
                <p className="text-xs text-slate-400">
                  Pre-filled with a sample Austin plumbing company
                </p>
              </div>
            </div>
            <BusinessSetupForm initial={SAMPLE_BUSINESS} onUpdate={update} />
          </div>
        </div>

        {/* Chat widget */}
        <div className="min-w-0 lg:col-span-3">
          <div className="flex h-full flex-col rounded-2xl border border-slate-200 bg-slate-50 p-4 shadow-sm sm:p-5">
            <div className="mb-3 flex items-center justify-between px-1">
              <h2 className="text-base font-semibold text-slate-900">
                Live Chat Widget
              </h2>
              <span className="rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-medium text-emerald-700">
                Customer view
              </span>
            </div>
            <div className="min-h-[420px] flex-1">
              <ChatWidget key={chatKey} business={business} heightClass="h-[520px]" />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
