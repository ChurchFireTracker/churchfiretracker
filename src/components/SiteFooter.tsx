import Link from "next/link";
import { formatIncidentDate } from "@/lib/format";
import { lastUpdatedDate, readSnapshot } from "@/lib/snapshot-data";

export function SiteFooter() {
  const updated = lastUpdatedDate(readSnapshot());

  return (
    <footer className="site-footer">
      <p>
        ChurchFireTracker.{" "}
        {updated
          ? `Last updated ${formatIncidentDate(updated, "day")}.`
          : "Last updated date unavailable."}
      </p>
      <nav aria-label="Footer">
        <Link href="/methodology/">Methodology</Link>
        {" · "}
        <a href="https://github.com/ChurchFireTracker/churchfiretracker/blob/main/data/LICENSE">
          Data license
        </a>
        {" · "}
        <a href="https://github.com/ChurchFireTracker/churchfiretracker">GitHub</a>
        {" · "}
        <a href="https://github.com/ChurchFireTracker/churchfiretracker/issues/new?template=correction.md">
          Corrections
        </a>
      </nav>
    </footer>
  );
}
