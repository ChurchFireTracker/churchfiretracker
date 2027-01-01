import type { Metadata } from "next";
import { GlobeExperience } from "@/components/GlobeExperience";
import { readSnapshot } from "@/lib/snapshot-data";

export const metadata: Metadata = {
  title: "ChurchFireTracker",
  description:
    "A source-backed record of churches damaged or destroyed by fire, vandalism, and other criminal attacks since 2000.",
  alternates: { canonical: "/" },
};

export default function HomePage() {
  const incidents = readSnapshot().features;
  return (
    <GlobeExperience
      initialIncidents={incidents}
      prebuiltIds={incidents.map((incident) => incident.id)}
    />
  );
}
