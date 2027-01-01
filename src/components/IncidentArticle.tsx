import { countryName } from "@/lib/countries";
import { formatAsOfDate, formatIncidentDate, formatLocation } from "@/lib/format";
import {
  causeLabel,
  DATE_PRECISION_LABELS,
  incidentTypeLabel,
  LOCATION_PRECISION_LABELS,
  OUTCOME_LABELS,
  SEVERITY_LABELS,
  SOURCE_TYPE_LABELS,
  SUPPORT_LABELS,
} from "@/lib/labels";
import { publicDataNotes } from "@/lib/public-notes";
import { schemaStartDate } from "@/lib/seo";
import { hasHistory } from "@/lib/validate";
import type { IncidentFeature } from "@/lib/types";
import { SourceStrength } from "./SourceStrength";
import { CitedFact } from "./CitedFact";
import { EvidenceBadge } from "./EvidenceBadge";
import { CiteThisRecord } from "./CiteThisRecord";
import { correctionUrl } from "@/lib/evidence";
import { SourceFavicon } from "./SourceFavicon";
import { ChurchPhoto } from "./ChurchPhoto";

export function IncidentArticle({
  incident,
  updated,
}: {
  incident: IncidentFeature;
  updated: string | null;
}) {
  const props = incident.properties;
  const location = formatLocation({
    city: props.city,
    region: props.region,
    country: countryName(props.country_iso2),
  });
  const asOf = formatAsOfDate(props.outcome_as_of);
  const notes = publicDataNotes(props.data_notes);
  const [lon, lat] = incident.geometry.coordinates;

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "Event",
    name: `${props.church_name}, ${formatIncidentDate(props.incident_date, props.date_precision)}`,
    startDate: schemaStartDate(props.incident_date, props.date_precision),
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
      <ChurchPhoto image={props.image} churchName={props.church_name} />
      <p className="detail-kicker">
        {formatIncidentDate(props.incident_date, props.date_precision)}
      </p>
      <h1>{props.church_name}</h1>
      <p>{location}</p>
      <p>
        <span className="type-label">{incidentTypeLabel(props.incident_type)}</span>
        <span className={`severity-badge severity-${props.severity}`}>
          {SEVERITY_LABELS[props.severity]}
        </span>
      </p>
      <p className="muted">{LOCATION_PRECISION_LABELS[props.location_precision]}</p>
      <p>
        <a href={`/?incident=${props.id}`}>View on the globe</a>
      </p>
      <EvidenceBadge sources={props.sources} outcomeAsOf={props.outcome_as_of} headingLevel="h2" />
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
          value={`${formatIncidentDate(props.incident_date, props.date_precision)}${
            props.date_precision !== "day"
              ? ` (${DATE_PRECISION_LABELS[props.date_precision]} precision)`
              : ""
          }`}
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
      <CiteThisRecord incident={incident} updated={updated} />
      <section>
        <h2>Description</h2>
        <p>{props.description}</p>
      </section>
      <SourceStrength sources={props.sources} />
      {notes ? (
        <section>
          <h2>Data notes</h2>
          <p>{notes}</p>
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
              <SourceFavicon url={source.url} publisher={source.publisher} />
              <div>
                <p>
                  <strong>{source.publisher}</strong>
                </p>
                <p>
                  <a href={source.url}>{source.title}</a>
                </p>
                <p>
                  {SOURCE_TYPE_LABELS[source.source_type]}
                  {source.published_at
                    ? ` · ${formatIncidentDate(source.published_at, "day")}`
                    : ""}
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
              </div>
            </li>
          ))}
        </ol>
      </section>
    </article>
  );
}
