"use client";

import { useMemo, useState } from "react";
import { countryName } from "@/lib/countries";
import { formatIncidentDate } from "@/lib/format";
import { causeLabel, incidentTypeLabel, SEVERITY_LABELS } from "@/lib/labels";
import type { IncidentFeature } from "@/lib/types";
import { ChurchPhoto } from "./ChurchPhoto";

type SortKey = "church" | "date" | "country" | "type" | "cause" | "severity";

type Props = {
  incidents: IncidentFeature[];
  onSelect: (id: string) => void;
  headingId?: string;
  heading?: string;
};

export function IncidentTable({
  incidents,
  onSelect,
  headingId = "list-heading",
  heading = "Incident list",
}: Props) {
  const [sortKey, setSortKey] = useState<SortKey>("date");
  const [direction, setDirection] = useState<"ascending" | "descending">("descending");

  const rows = useMemo(() => {
    const copy = [...incidents];
    copy.sort((a, b) => {
      const left = valueFor(a, sortKey);
      const right = valueFor(b, sortKey);
      return direction === "ascending" ? left.localeCompare(right) : right.localeCompare(left);
    });
    return copy;
  }, [incidents, sortKey, direction]);

  function toggle(next: SortKey) {
    if (sortKey === next) {
      setDirection((value) => (value === "ascending" ? "descending" : "ascending"));
      return;
    }
    setSortKey(next);
    setDirection("ascending");
  }

  return (
    <section className="list-view" aria-labelledby={headingId}>
      <h2 id={headingId}>{heading}</h2>
      {incidents.length === 0 ? <p>No published incidents match these filters.</p> : null}
      <table>
        <caption className="list-caption">Published incidents matching the current filters</caption>
        <thead>
          <tr>
            {(
              [
                ["church", "Church"],
                ["date", "Date"],
                ["country", "Country"],
                ["type", "Type"],
                ["cause", "Cause"],
                ["severity", "Severity"],
              ] as Array<[SortKey, string]>
            ).map(([key, label]) => (
              <th key={key} scope="col" aria-sort={sortKey === key ? direction : "none"}>
                <button type="button" onClick={() => toggle(key)}>
                  {label}
                </button>
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((incident) => (
            <tr key={incident.id}>
              <td>
                <button type="button" className="icon-button" onClick={() => onSelect(incident.id)}>
                  <ChurchPhoto
                    image={incident.properties.image}
                    churchName={incident.properties.church_name}
                    compact
                  />
                  {incident.properties.church_name}
                </button>
              </td>
              <td>
                {formatIncidentDate(
                  incident.properties.incident_date,
                  incident.properties.date_precision,
                )}
              </td>
              <td>{countryName(incident.properties.country_iso2)}</td>
              <td>{incidentTypeLabel(incident.properties.incident_type)}</td>
              <td>{causeLabel(incident.properties.cause, incident.properties.incident_type)}</td>
              <td>{SEVERITY_LABELS[incident.properties.severity]}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  );
}

function valueFor(incident: IncidentFeature, key: SortKey): string {
  if (key === "church") return incident.properties.church_name;
  if (key === "date") return incident.properties.incident_date;
  if (key === "country") return countryName(incident.properties.country_iso2);
  if (key === "type") return incident.properties.incident_type;
  if (key === "cause") return incident.properties.cause;
  return incident.properties.severity;
}
