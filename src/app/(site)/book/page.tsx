import { redirect } from "next/navigation";
import { DEMO_SLUG } from "@/lib/types";

export default function BookIndex() {
  redirect(`/book/${DEMO_SLUG}`);
}
