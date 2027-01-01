import { causeLabel, CAUSE_SHAPES } from "@/lib/labels";
import { CAUSES } from "@/lib/types";

function CauseIcon({ cause }: { cause: (typeof CAUSES)[number] }) {
  if (cause === "confirmed_criminal") {
    return (
      <svg className="swatch" viewBox="0 0 16 16" aria-hidden="true">
        <polygon points="8,1 15,8 8,15 1,8" fill="var(--cause-confirmed)" />
      </svg>
    );
  }
  if (cause === "suspected_criminal") {
    return (
      <svg className="swatch" viewBox="0 0 16 16" aria-hidden="true">
        <polygon points="8,1 15,15 1,15" fill="var(--cause-suspected)" />
      </svg>
    );
  }
  if (cause === "accidental") {
    return (
      <svg className="swatch" viewBox="0 0 16 16" aria-hidden="true">
        <circle cx="8" cy="8" r="6" fill="var(--cause-accidental)" />
      </svg>
    );
  }
  return (
    <svg className="swatch" viewBox="0 0 16 16" aria-hidden="true">
      <rect x="2" y="2" width="12" height="12" fill="var(--cause-undetermined)" />
    </svg>
  );
}

export function Legend() {
  return (
    <aside className="legend" aria-labelledby="legend-heading">
      <h2 id="legend-heading">Cause</h2>
      <ul>
        {CAUSES.map((cause) => (
          <li key={cause}>
            <CauseIcon cause={cause} />
            <span>
              {causeLabel(cause)} ({CAUSE_SHAPES[cause].toLowerCase()})
            </span>
          </li>
        ))}
        <li>
          <svg className="swatch" viewBox="0 0 16 16" aria-hidden="true">
            <circle
              cx="8"
              cy="8"
              r="6"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.5"
              strokeDasharray="2 2"
            />
          </svg>
          <span>Dashed ring: approximate or city-level location</span>
        </li>
      </ul>
    </aside>
  );
}
