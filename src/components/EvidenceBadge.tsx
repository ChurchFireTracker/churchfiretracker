import { formatAsOfDate } from "@/lib/format";
import { EVIDENCE_LABELS, highestTier } from "@/lib/evidence";
import type { IncidentSource } from "@/lib/types";

type Props = {
  sources: IncidentSource[];
  outcomeAsOf: string | null;
  headingLevel?: "h2" | "h3";
};

export function EvidenceBadge({ sources, outcomeAsOf, headingLevel = "h3" }: Props) {
  const Heading = headingLevel;
  const tier = highestTier(sources);
  const asOf = formatAsOfDate(outcomeAsOf);

  return (
    <section className="evidence-badge" aria-labelledby="evidence-heading">
      <Heading id="evidence-heading">Evidence</Heading>
      <p>
        <strong>{EVIDENCE_LABELS[tier]}</strong>
        {" · "}
        {sources.length} {sources.length === 1 ? "source" : "sources"}
      </p>
      {asOf ? <p>Outcome as of {asOf}</p> : <p>Outcome as of date not stated</p>}
      <details>
        <summary>How evidence tiers work</summary>
        <p>
          The badge uses the highest source tier linked to the incident: court record, then
          investigators, then official statement, then news only.{" "}
          <a href="/methodology/#evidence">Read the evidence notes</a>.
        </p>
      </details>
    </section>
  );
}
