import ChatWidget from "@/components/ChatWidget";
import { getBusinessBySlug } from "@/lib/store";
import { DEMO_BUSINESS } from "@/lib/types";

export const dynamic = "force-dynamic";

export default async function WidgetPage({
  searchParams,
}: {
  searchParams: Promise<{ slug?: string }>;
}) {
  const { slug } = await searchParams;
  const business = (slug ? await getBusinessBySlug(slug) : null) ?? DEMO_BUSINESS;

  return (
    <div className="flex h-screen flex-col bg-slate-50 p-3">
      <ChatWidget
        business={business}
        businessSlug={business.slug}
        compact
        heightClass="flex-1"
      />
    </div>
  );
}
