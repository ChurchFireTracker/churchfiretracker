import type { Metadata } from "next";
import { StatsView } from "@/components/StatsView";
import { readSnapshot } from "@/lib/snapshot-data";

export const metadata: Metadata = {
  title: "Statistics",
};

export default function StatsPage() {
  return <StatsView initialIncidents={readSnapshot().features} />;
}
