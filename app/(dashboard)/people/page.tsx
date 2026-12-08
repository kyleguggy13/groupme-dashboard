import { redirect } from "next/navigation";
import { withPeriodSelection } from "@/lib/period-link";

/** The People list became the Recap; people are now picked from Rankings. */
export default async function People({ searchParams }: { searchParams: Promise<{ period?: string; from?: string; to?: string }> }) {
  const { period, from, to } = await searchParams;
  redirect(withPeriodSelection("/rankings", { period, from, to }));
}
