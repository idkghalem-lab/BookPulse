import BookingPage from "@/components/BookingPage";
import { getBusiness } from "@/lib/store";

export const dynamic = "force-dynamic";

export default async function BookRoute() {
  const business = await getBusiness();
  return <BookingPage business={business} />;
}
