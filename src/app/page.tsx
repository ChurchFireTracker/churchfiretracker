import { Suspense } from "react";
import { GlobeExperience, GlobeFallback } from "@/components/GlobeExperience";

export default function HomePage() {
  return (
    <Suspense fallback={<GlobeFallback />}>
      <GlobeExperience />
    </Suspense>
  );
}
