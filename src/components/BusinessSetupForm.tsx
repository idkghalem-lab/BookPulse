"use client";

import { useState } from "react";
import type { BusinessConfig } from "@/lib/types";

interface Props {
  initial: BusinessConfig;
  onUpdate: (business: BusinessConfig) => void;
}

export default function BusinessSetupForm({ initial, onUpdate }: Props) {
  const [form, setForm] = useState({
    name: initial.name,
    type: initial.type,
    services: initial.services.map((s) => `${s.name} — ${s.price}`).join("\n"),
    hours: initial.hours,
    phone: initial.phone,
    address: initial.address,
  });
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);

  function set(field: keyof typeof form, value: string) {
    setForm((f) => ({ ...f, [field]: value }));
    setSaved(false);
  }

  function parseServices(raw: string) {
    return raw
      .split("\n")
      .map((line) => line.trim())
      .filter(Boolean)
      .map((line) => {
        const idx = line.search(/\s[-–—:]\s|\s\$/);
        if (idx === -1) return { name: line, price: "Call for pricing" };
        const name = line.slice(0, idx).trim();
        const price = line.slice(idx).replace(/^\s*[-–—:]\s*/, "").trim();
        return { name, price };
      });
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const business: BusinessConfig = {
      name: form.name,
      type: form.type,
      services: parseServices(form.services),
      hours: form.hours,
      phone: form.phone,
      address: form.address,
    };
    setSaving(true);
    try {
      await fetch("/api/business", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(business),
      });
    } catch {
      // local update still applies for the demo
    }
    onUpdate(business);
    setSaving(false);
    setSaved(true);
  }

  const inputCls =
    "w-full rounded-lg border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 outline-none transition focus:border-blue-400 focus:ring-2 focus:ring-blue-100";
  const labelCls = "mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-500";

  return (
    <form onSubmit={submit} className="space-y-4">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div>
          <label className={labelCls}>Business Name</label>
          <input
            className={inputCls}
            value={form.name}
            onChange={(e) => set("name", e.target.value)}
            required
          />
        </div>
        <div>
          <label className={labelCls}>Business Type</label>
          <input
            className={inputCls}
            value={form.type}
            onChange={(e) => set("type", e.target.value)}
            placeholder="Plumbing, HVAC, Dental…"
            required
          />
        </div>
      </div>

      <div>
        <label className={labelCls}>Services &amp; Pricing</label>
        <textarea
          className={`${inputCls} h-36 resize-y font-mono text-xs leading-relaxed`}
          value={form.services}
          onChange={(e) => set("services", e.target.value)}
          placeholder={"One service per line, e.g.\nDrain Cleaning — $149\nWater Heater Repair — $199"}
          required
        />
        <p className="mt-1 text-xs text-slate-400">
          One per line: Service name — price
        </p>
      </div>

      <div>
        <label className={labelCls}>Working Hours</label>
        <input
          className={inputCls}
          value={form.hours}
          onChange={(e) => set("hours", e.target.value)}
          placeholder="Mon–Fri 7 AM – 6 PM"
          required
        />
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div>
          <label className={labelCls}>Phone</label>
          <input
            className={inputCls}
            value={form.phone}
            onChange={(e) => set("phone", e.target.value)}
          />
        </div>
        <div>
          <label className={labelCls}>Address</label>
          <input
            className={inputCls}
            value={form.address}
            onChange={(e) => set("address", e.target.value)}
          />
        </div>
      </div>

      <button
        type="submit"
        disabled={saving}
        className="w-full rounded-lg bg-blue-600 px-4 py-3 text-sm font-semibold text-white transition hover:bg-blue-700 disabled:opacity-60"
      >
        {saving ? "Updating…" : "Update AI Agent"}
      </button>
      {saved && (
        <p className="text-center text-xs font-medium text-emerald-600">
          AI agent updated — the chat is using this business info now.
        </p>
      )}
    </form>
  );
}
