import ChatWidget from "@/components/ChatWidget";
import { getBusiness } from "@/lib/store";

export const dynamic = "force-dynamic";

export default async function WidgetPage() {
  const business = await getBusiness();

  return (
    <div className="flex h-screen flex-col bg-slate-50 p-3">
      <ChatWidget business={business} compact heightClass="flex-1" />
    </div>
  );
}
