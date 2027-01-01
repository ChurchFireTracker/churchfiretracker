"use client";

import { countryName } from "@/lib/countries";
import { formatAsOfDate, formatIncidentDate, formatLocation } from "@/lib/format";
import {
  causeLabel,
  incidentTypeLabel,
  LOCATION_PRECISION_LABELS,
  OUTCOME_LABELS,
  SEVERITY_LABELS,
  SOURCE_TYPE_LABELS,
  SUPPORT_LABELS,
} from "@/lib/labels";
import { hasHistory } from "@/lib/validate";
import type { IncidentFeature } from "@/lib/types";
import { SourceStrength } from "./SourceStrength";
import { CitedFact } from "./CitedFact";
import { EvidenceBadge } from "./EvidenceBadge";
import { correctionUrl } from "@/lib/evidence";
import { SourceFavicon } from "./SourceFavicon";
import { ChurchPhoto } from "./ChurchPhoto";

type Props = {
  incident: IncidentFeature;
  onClose: () => void;
};

export function DetailPanel({ incident, onClose }: Props) {
  const props = incident.properties;
  const location = formatLocation({
    city: props.city,
    region: props.region,
    country: countryName(props.country_iso2),
  });
  const asOf = formatAsOfDate(props.outcome_as_of);

  return (
    <aside className="detail-panel" role="dialog" aria-modal="true" aria-labelledby="detail-title">
      <button type="button" className="detail-close" onClick={onClose} aria-label="Close">
        <span aria-hidden="true">×</span>
      </button>
      {props.image ? (
        <ChurchPhoto image={props.image} churchName={props.church_name} />
      ) : (
        <div className="detail-hero" aria-hidden="true">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/globe/poster.webp" alt="" />
        </div>
      )}
      <p className="detail-kicker">{formatIncidentDate(props.incident_date, props.date_precision)}</p>
      <h2 id="detail-title">{props.church_name}</h2>
      <p className="detail-place">{location}</p>
      <p>
        <span className="type-label">{incidentTypeLabel(props.incident_type)}</span>
        <span className={`severity-badge severity-${props.severity}`}>
          {SEVERITY_LABELS[props.severity]}
        </span>
      </p>
      <p>
        <a href={`/incident/${props.id}/`}>Open shareable incident page</a>
      </p>
      <p className="muted">{LOCATION_PRECISION_LABELS[props.location_precision]}</p>
      {props.location_precision !== "exact" ? (
        <p>
          The marker is placed at a {props.location_precision === "city" ? "city" : "approximate"}{" "}
          coordinate, not a confirmed building location.
        </p>
      ) : null}

      <EvidenceBadge sources={props.sources} outcomeAsOf={props.outcome_as_of} />

      <dl className="meta-list">
        <CitedFact
          label="Incident type"
          value={incidentTypeLabel(props.incident_type)}
          field="type"
          sources={props.sources}
        />
        <CitedFact label="Location" value={location} field="location" sources={props.sources} />
        <CitedFact
          label="Incident date"
          value={`${formatIncidentDate(props.incident_date, props.date_precision)}${props.date_precision !== "day" ? ` (${props.date_precision} precision)` : ""}`}
          field="date"
          sources={props.sources}
        />
        <CitedFact
          label="Cause"
          value={causeLabel(props.cause, props.incident_type)}
          field="cause"
          sources={props.sources}
        />
        <CitedFact
          label="Severity"
          value={SEVERITY_LABELS[props.severity]}
          field="severity"
          sources={props.sources}
        />
        <CitedFact
          label="Investigation outcome"
          value={`${OUTCOME_LABELS[props.outcome]}${asOf ? ` as of ${asOf}` : ""}`}
          field="outcome"
          sources={props.sources}
        />
      </dl>
      <p>
        <a href={correctionUrl(props.id)}>Suggest a correction</a>
      </p>

      <section>
        <h3>Description</h3>
        <p>{props.description}</p>
      </section>

      <SourceStrength sources={props.sources} />

      {props.data_notes ? (
        <section className="notes">
          <h3>Data notes</h3>
          <p>{props.data_notes}</p>
        </section>
      ) : null}

      {hasHistory(incident) ? (
        <section className="history">
          <h3>Church history</h3>
          {props.year_built ? <p>Year built: {props.year_built}</p> : null}
          {props.year_built_note ? <p>{props.year_built_note}</p> : null}
          {props.history_note ? <p>{props.history_note}</p> : null}
        </section>
      ) : null}

      <section className="sources">
        <h3>Sources</h3>
        {props.sources.length === 0 ? (
          <p>No sources are attached to this published record.</p>
        ) : (
          <ol>
            {props.sources.map((source) => (
              <li key={source.id} className="source-card">
                <SourceFavicon url={source.url} publisher={source.publisher} />
                <div>
                <p>
                  <strong>{source.publisher}</strong>
                </p>
                <p>
                  <a href={source.url} rel="noreferrer" target="_blank">
                    {source.title}
                  </a>
                </p>
                <p>
                  {SOURCE_TYPE_LABELS[source.source_type]}
                  {source.published_at
                    ? ` · ${formatIncidentDate(source.published_at, "day")}`
                    : ""}
                  {source.language ? ` · ${source.language}` : ""}
                </p>
                {source.archive_url ? (
                  <p>
                    <a href={source.archive_url} rel="noreferrer" target="_blank">
                      Archive copy
                    </a>
                  </p>
                ) : null}
                <p>
                  Supports:{" "}
                  {source.supports.map((field) => SUPPORT_LABELS[field] ?? field).join(", ")}
                </p>
                </div>
              </li>
            ))}
          </ol>
        )}
      </section>
    </aside>
  );
}
