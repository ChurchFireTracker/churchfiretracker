"use client";

import { formatIncidentDate } from "@/lib/format";
import { incidentTypeLabel } from "@/lib/labels";
import type { IncidentFeature } from "@/lib/types";

type Props = {
  incidents: IncidentFeature[];
  onSelect: (id: string) => void;
};

export function IncidentList({ incidents, onSelect }: Props) {
  return (
    <section className="incident-drawer" aria-labelledby="incident-list-heading">
      <h2 id="incident-list-heading">Incidents in view</h2>
      {incidents.length === 0 ? (
        <p>No incidents match the current filters.</p>
      ) : (
        <ul>
          {incidents.map((incident) => (
            <li key={incident.id}>
              <button type="button" onClick={() => onSelect(incident.id)}>
                {incident.properties.church_name}
                {", "}
                {incidentTypeLabel(incident.properties.incident_type)}
                {", "}
                {formatIncidentDate(
                  incident.properties.incident_date,
                  incident.properties.date_precision,
                )}
              </button>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
