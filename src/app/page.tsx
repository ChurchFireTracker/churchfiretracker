import { GlobeExperience } from "@/components/GlobeExperience";
import { readSnapshot } from "@/lib/snapshot-data";

export default function HomePage() {
  const incidents = readSnapshot().features;
  return <GlobeExperience initialIncidents={incidents} />;
}
