import { SUPPORT_LABELS } from "@/lib/labels";
import { STRENGTH_LABELS, sourceStrengthRows } from "@/lib/source-strength";
import type { IncidentSource } from "@/lib/types";

export function SourceStrength({ sources }: { sources: IncidentSource[] }) {
  const rows = sourceStrengthRows(sources);
  return (
    <section className="notes" aria-labelledby="source-strength-heading">
      <h3 id="source-strength-heading">Source strength</h3>
      <p className="muted">
        Each field shows the strongest linked source type that supports it: court, official, or
        news.
      </p>
      <ul className="strength-list">
        {rows.map((row) => (
          <li key={row.field}>
            <span>{SUPPORT_LABELS[row.field] ?? row.field}</span>
            <span>{STRENGTH_LABELS[row.strength]}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}
