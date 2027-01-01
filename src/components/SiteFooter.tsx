import Link from "next/link";
import { formatIncidentDate } from "@/lib/format";
import { lastUpdatedDate, readSnapshot } from "@/lib/snapshot-data";

export function SiteFooter() {
  const updated = lastUpdatedDate(readSnapshot());

  return (
    <footer className="site-footer">
      <Link className="footer-brand" href="/">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/brand/mark-small.svg" width={36} height={36} alt="" />
        <span className="brand-word">ChurchFireTracker</span>
      </Link>
      <p>
        A source-backed record of churches damaged or destroyed by fire, vandalism, and other
        criminal attacks since 2000.{" "}
        {updated
          ? `Last updated ${formatIncidentDate(updated, "day")}.`
          : "Last updated date unavailable."}
      </p>
      <nav aria-label="Footer">
        <Link href="/methodology/">Methodology</Link>
        <Link href="/data/">Open data</Link>
        <a href="https://x.com/ChurchFireTrack">X @ChurchFireTrack</a>
        <a href="https://www.instagram.com/churchfiretracker/">Instagram @churchfiretracker</a>
        <a href="https://github.com/ChurchFireTracker/churchfiretracker">Open source</a>
        <a href="https://github.com/ChurchFireTracker/churchfiretracker/blob/main/data/LICENSE">
          Data license CC BY 4.0
        </a>
        <a href="https://github.com/ChurchFireTracker/churchfiretracker/blob/main/LICENSE">
          Code license MIT
        </a>
        <a href="https://github.com/ChurchFireTracker/churchfiretracker/issues/new?template=correction.md">
          Corrections
        </a>
      </nav>
    </footer>
  );
}
