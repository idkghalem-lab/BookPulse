import { notFound } from "next/navigation";
import BookingPage from "@/components/BookingPage";
import { getBusinessBySlug } from "@/lib/store";

export const dynamic = "force-dynamic";

export default async function BookBusinessPage({
  params,
}: {
  params: Promise<{ businessSlug: string }>;
}) {
  const { businessSlug } = await params;
  const business = await getBusinessBySlug(businessSlug);
  if (!business) notFound();

  return <BookingPage business={business} businessSlug={business.slug} />;
}
