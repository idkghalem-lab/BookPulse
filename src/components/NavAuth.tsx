"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import CopyBookingLink from "@/components/CopyBookingLink";

interface MeResponse {
  user: { id: string; email: string } | null;
  business: { slug: string; name: string } | null;
}

export default function NavAuth() {
  const [me, setMe] = useState<MeResponse | null>(null);

  useEffect(() => {
    fetch("/api/me", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : { user: null, business: null }))
      .then(setMe)
      .catch(() => setMe({ user: null, business: null }));
  }, []);

  if (!me) {
    return <div className="h-9 w-24 animate-pulse rounded-lg bg-slate-100" />;
  }

  if (me.user && me.business) {
    return (
      <>
        <CopyBookingLink
          className="hidden lg:inline-flex"
          label="Copy booking link"
          slug={me.business.slug}
        />
        <Link
          href="/dashboard"
          className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-blue-700"
        >
          Dashboard
        </Link>
      </>
    );
  }

  return (
    <>
      <Link
        href="/login"
        className="rounded-lg px-3 py-2 text-sm font-medium text-slate-600 transition hover:bg-slate-100 hover:text-slate-900"
      >
        Log in
      </Link>
      <Link
        href="/signup"
        className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-blue-700"
      >
        Sign up
      </Link>
    </>
  );
}
