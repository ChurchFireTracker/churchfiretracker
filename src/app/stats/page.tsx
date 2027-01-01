import type { Metadata } from "next";
import { StatsView } from "@/components/StatsView";
import { readSnapshot } from "@/lib/snapshot-data";

export const metadata: Metadata = {
  title: "Statistics",
  description:
    "Charts and tables of published ChurchFireTracker incidents by year, country, type, cause, and source coverage.",
  alternates: { canonical: "/stats/" },
};

export default function StatsPage() {
  return <StatsView initialIncidents={readSnapshot().features} />;
}
