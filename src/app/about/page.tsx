import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "About",
  description:
    "About ChurchFireTracker: an open-source, source-backed record of church damage, with open data and correction links.",
  alternates: { canonical: "/about/" },
};

export default function AboutPage() {
  return (
    <main id="main" className="page">
      <h1>About ChurchFireTracker</h1>
      <p className="lede">
        ChurchFireTracker is an open-source, transparent record of churches damaged or destroyed by
        fire, vandalism, and other criminal attacks since 2000. Every public incident is tied to
        cited sources.
      </p>
      <h2>Open data</h2>
      <p>
        The current published snapshot is available as GeoJSON and as the seed CSV files used to
        build that snapshot. The dataset is licensed under CC BY 4.0.
      </p>
      <ul>
        <li>
          <a href="/data/incidents.geojson">Published incidents (GeoJSON)</a>
        </li>
        <li>
          <a href="https://github.com/ChurchFireTracker/churchfiretracker/tree/main/data/seed">
            Seed CSV files
          </a>
        </li>
        <li>
          <a href="https://github.com/ChurchFireTracker/churchfiretracker/blob/main/data/LICENSE">
            Data license
          </a>
        </li>
      </ul>
      <h2>Source code</h2>
      <p>
        The application source is on GitHub:{" "}
        <a href="https://github.com/ChurchFireTracker/churchfiretracker">
          ChurchFireTracker/churchfiretracker
        </a>
        . Code is licensed under the MIT License.
      </p>
      <h2>How records are chosen</h2>
      <p>
        Inclusion, classification, and publication rules are described on the{" "}
        <Link href="/methodology/">methodology page</Link>. Corrections need a source URL and can be
        filed as GitHub issues.
      </p>
    </main>
  );
}
