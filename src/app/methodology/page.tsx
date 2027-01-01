import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "Methodology",
  description:
    "Inclusion, classification, evidence, and publication rules for ChurchFireTracker incident records.",
  alternates: { canonical: "/methodology/" },
};

export default function MethodologyPage() {
  return (
    <main id="main" className="page">
      <h1>Methodology</h1>
      <p className="lede">
        ChurchFireTracker records published, source-backed facts about churches damaged or destroyed
        by fire, vandalism, and other criminal attacks. This page describes the rules used to
        include, classify, and publish those records.
      </p>

      <h2>Inclusion criteria</h2>
      <p>A record may be included when all of the following are true:</p>
      <ul>
        <li>The building is a Christian place of worship, including a former or unused church.</li>
        <li>The incident occurred on or after 1 January 2000.</li>
        <li>
          The building was damaged or destroyed by fire from any cause, or physically damaged or
          destroyed by a deliberate criminal act.
        </li>
        <li>The record is supported by sources that can be cited.</li>
      </ul>
      <p>Criminal acts in scope are:</p>
      <ul>
        <li>Explosion or an explosive device</li>
        <li>Vandalism, including damage to altars, statues, tabernacles, windows, and graffiti</li>
        <li>Break-in or theft that damages the building or its fixtures</li>
      </ul>
      <p>
        Church halls and rectories are outside the current scope, even when they stand on the same
        site as a church. Incidents with no physical damage, such as threats or hoaxes, are
        excluded.
      </p>

      <h2>Cause classification</h2>
      <ul>
        <li>
          <strong>Confirmed criminal act</strong> requires an official finding, a charge-backed
          determination, or a conviction. For fires, the public label is confirmed arson.
        </li>
        <li>
          <strong>Suspected criminal act</strong> requires police, fire officials, or prosecutors to
          say so. For fires, the public label is suspected arson. Media speculation is not enough.
        </li>
        <li>
          <strong>Accidental</strong> requires an official determination and applies only to fire
          and explosion.
        </li>
        <li>
          <strong>Undetermined</strong> is used when none of the rules above is met.
        </li>
      </ul>
      <p>
        Vandalism and break-ins are criminal by nature, but they are still classified by what
        authorities have stated.
      </p>

      <h2>Severity</h2>
      <ul>
        <li>
          <strong>Total loss</strong> means the church building was destroyed or left unrestorable
          as a place of worship without reconstruction. Examples include a fire that guts the
          building, or an explosion that collapses the structure.
        </li>
        <li>
          <strong>Major damage</strong> means substantial structural or interior damage that left
          the building unusable for a period, without amounting to total loss. Examples include a
          fire that destroys the roof while walls remain, or vandalism that wrecks the sanctuary
          interior.
        </li>
        <li>
          <strong>Minor damage</strong> means limited damage, with the main worship space largely
          intact or quickly returned to use. Examples include a contained fire in a side room, or
          broken windows and damaged fixtures after a break-in.
        </li>
      </ul>
      <p>
        Where sources leave the degree of loss unclear, the uncertainty is recorded in the
        incident&apos;s data notes.
      </p>

      <h2>Investigation outcome</h2>
      <p>The outcome field records the latest sourced investigative or judicial status:</p>
      <ul>
        <li>Arrested</li>
        <li>Charged</li>
        <li>Convicted</li>
        <li>Acquitted</li>
        <li>Charges dropped</li>
        <li>No charges</li>
        <li>Unknown</li>
      </ul>
      <p>
        Each outcome is paired with an &quot;as of&quot; date: the publication date of the latest
        source reviewed that confirms that status. If no reviewed source states an investigative
        outcome, the outcome is recorded as unknown.
      </p>

      <h2 id="evidence">Evidence tiers</h2>
      <p>
        Each incident shows the highest tier among its linked sources: court record, then
        investigators, then official statement, then news only. Field markers show which sources
        support a specific fact. A fact with no supporting source is labelled as not stated in
        sources.
      </p>

      <h2>Source hierarchy</h2>
      <p>When sources conflict, the following order is used:</p>
      <ol>
        <li>Court records and court findings</li>
        <li>Investigator findings, including police and fire records</li>
        <li>Official statements</li>
        <li>News reports</li>
      </ol>
      <p>
        A lower-ranked source does not override a higher-ranked source. Remaining conflicts are
        described in data notes rather than resolved by inference.
      </p>

      <h2>Publication requirements</h2>
      <p>
        An incident is published only when linked sources support the description, the cause, and
        the severity. Draft and in-review records are not shown on the public site.
      </p>
      <p>
        The public interface shows date precision and location precision. A month-precision date is
        displayed as a month and year, for example March 2019. Approximate and city-level markers
        use a distinct dashed ring and are labelled in the detail panel.
      </p>

      <h2>Images</h2>
      <p>
        Each published church may show one photograph. The first choice is a Wikimedia Commons file
        with a free license: CC0, public domain, CC BY, or CC BY-SA. The caption credits the artist
        and license and links to the Commons file page.
      </p>
      <p>
        If no free Commons image is found, the site may hotlink a preview image from a cited article.
        Those previews are not rehosted. The caption names the outlet, links to the article, and
        labels the picture as a preview from the cited article. Broken image URLs are marked during
        the weekly link check and then hidden.
      </p>

      <h2>Public change log</h2>
      <p>
        Changes to published incidents are recorded in a public change log. The initial seed set of
        15 fire incidents was published after linked sources were checked for support of
        description, cause, and severity. Later corrections will be logged with the field changed
        and the reason.
      </p>

      <h2>Known coverage gaps</h2>
      <ul>
        <li>
          Language and media bias: incidents reported in widely indexed languages and outlets are
          easier to verify.
        </li>
        <li>Minor fires are under-reported relative to fires that destroy a building.</li>
        <li>
          Minor vandalism is heavily under-reported. The dataset prioritizes verifiable major
          incidents first.
        </li>
        <li>
          The initial public dataset is small and currently consists of fire incidents. Absence from
          the map is not evidence that no incident occurred.
        </li>
      </ul>

      <h2>Corrections</h2>
      <p>
        To report a correction or a missing incident, open a GitHub issue and include source URLs.
        See the{" "}
        <a href="https://github.com/ChurchFireTracker/churchfiretracker/issues">issue tracker</a>{" "}
        and the templates for a new incident or a correction.
      </p>

      <h2>Licensing</h2>
      <p>
        Application code is licensed under the MIT License. The open-data snapshot is licensed under{" "}
        <a href="https://creativecommons.org/licenses/by/4.0/">CC BY 4.0</a>. See the{" "}
        <Link href="/about/">about page</Link> for download links.
      </p>
    </main>
  );
}
