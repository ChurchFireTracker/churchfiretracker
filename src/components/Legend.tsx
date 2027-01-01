import { incidentTypeLabel } from "@/lib/labels";
import { INCIDENT_TYPES } from "@/lib/types";

export function Legend() {
  return (
    <aside className="legend" aria-labelledby="legend-heading">
      <h2 id="legend-heading">Incident type</h2>
      <ul>
        {INCIDENT_TYPES.map((incidentType) => (
          <li key={incidentType}>
            <span className={`swatch dot-${incidentType}`} aria-hidden="true" />
            <span>{incidentTypeLabel(incidentType)}</span>
          </li>
        ))}
        <li>
          <span>
            Each published incident has its own marker. Size follows severity. A dashed ring marks
            an approximate or city-level location.
          </span>
        </li>
      </ul>
    </aside>
  );
}
