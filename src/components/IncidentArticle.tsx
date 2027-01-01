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

export function IncidentArticle({ incident }: { incident: IncidentFeature }) {
  const props = incident.properties;
  const location = formatLocation({
    city: props.city,
    region: props.region,
    country: countryName(props.country_iso2),
  });
  const asOf = formatAsOfDate(props.outcome_as_of);
  const [lon, lat] = incident.geometry.coordinates;

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "Event",
    name: `${props.church_name}, ${formatIncidentDate(props.incident_date, props.date_precision)}`,
    startDate: props.incident_date,
    description: props.description,
    eventStatus: "https://schema.org/EventCompleted",
    location: {
      "@type": "Place",
      name: props.church_name,
      address: location,
      geo: {
        "@type": "GeoCoordinates",
        latitude: lat,
        longitude: lon,
      },
    },
  };

  return (
    <article className="incident-page">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />
      <p className="type-label">{incidentTypeLabel(props.incident_type)}</p>
      <h1>{props.church_name}</h1>
      <p>{location}</p>
      <p className="muted">{LOCATION_PRECISION_LABELS[props.location_precision]}</p>
      <p>
        <a href={`/?incident=${props.id}`}>View on the globe</a>
      </p>
      <dl className="meta-list">
        <div>
          <dt>Incident date</dt>
          <dd>
            {formatIncidentDate(props.incident_date, props.date_precision)}
            {props.date_precision !== "day" ? ` (${props.date_precision} precision)` : ""}
          </dd>
        </div>
        <div>
          <dt>Cause</dt>
          <dd>{causeLabel(props.cause, props.incident_type)}</dd>
        </div>
        <div>
          <dt>Severity</dt>
          <dd>{SEVERITY_LABELS[props.severity]}</dd>
        </div>
        <div>
          <dt>Investigation outcome</dt>
          <dd>
            {OUTCOME_LABELS[props.outcome]}
            {asOf ? ` as of ${asOf}` : ""}
          </dd>
        </div>
      </dl>
      <section>
        <h2>Description</h2>
        <p>{props.description}</p>
      </section>
      <SourceStrength sources={props.sources} />
      {props.data_notes ? (
        <section>
          <h2>Data notes</h2>
          <p>{props.data_notes}</p>
        </section>
      ) : null}
      {hasHistory(incident) ? (
        <section>
          <h2>Church history</h2>
          {props.year_built ? <p>Year built: {props.year_built}</p> : null}
          {props.year_built_note ? <p>{props.year_built_note}</p> : null}
          {props.history_note ? <p>{props.history_note}</p> : null}
        </section>
      ) : null}
      <section className="sources">
        <h2>Sources</h2>
        <ol>
          {props.sources.map((source) => (
            <li key={source.id} className="source-card">
              <p>
                <strong>{source.publisher}</strong>
              </p>
              <p>
                <a href={source.url}>{source.title}</a>
              </p>
              <p>
                {SOURCE_TYPE_LABELS[source.source_type]}
                {source.published_at ? ` · ${formatIncidentDate(source.published_at, "day")}` : ""}
              </p>
              {source.archive_url ? (
                <p>
                  <a href={source.archive_url}>Archive copy</a>
                </p>
              ) : null}
              <p>
                Supports:{" "}
                {source.supports.map((field) => SUPPORT_LABELS[field] ?? field).join(", ")}
              </p>
            </li>
          ))}
        </ol>
      </section>
    </article>
  );
}
