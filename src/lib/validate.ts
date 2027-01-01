import type {
  Cause,
  ChurchImage,
  DatePrecision,
  IncidentCollection,
  IncidentFeature,
  IncidentSource,
  IncidentType,
  LocationPrecision,
  Outcome,
  Severity,
  SourceType,
} from "./types";
import {
  CAUSES,
  DATE_PRECISIONS,
  INCIDENT_TYPES,
  LOCATION_PRECISIONS,
  OUTCOMES,
  SEVERITIES,
  SOURCE_TYPES,
} from "./types";
import { accidentalAllowed } from "./labels";
import { publicDataNotes } from "./public-notes";

function isOneOf<T extends string>(value: unknown, allowed: readonly T[]): value is T {
  return typeof value === "string" && (allowed as readonly string[]).includes(value);
}

function asString(value: unknown): string | null {
  return typeof value === "string" && value.trim() !== "" ? value : null;
}

function asNullableString(value: unknown): string | null {
  if (value == null) return null;
  return typeof value === "string" ? value : null;
}

function parseImage(value: unknown): ChurchImage | null {
  if (!value || typeof value !== "object") return null;
  const image = value as Record<string, unknown>;
  const imageUrl = asString(image.image_url);
  const sourcePage = asString(image.source_page_url);
  const credit = asString(image.credit);
  if (!imageUrl || !sourcePage || !credit) return null;
  if (image.kind !== "commons" && image.kind !== "article_preview") return null;
  return {
    kind: image.kind,
    image_url: imageUrl,
    source_page_url: sourcePage,
    credit,
    license: asNullableString(image.license),
    license_url: asNullableString(image.license_url),
    width: typeof image.width === "number" ? image.width : null,
    height: typeof image.height === "number" ? image.height : null,
  };
}

function parseSource(value: unknown): IncidentSource | null {
  if (!value || typeof value !== "object") return null;
  const source = value as Record<string, unknown>;
  const id = asString(source.id);
  const url = asString(source.url);
  const publisher = asString(source.publisher);
  const title = asString(source.title);
  if (!id || !url || !publisher || !title) return null;
  if (!isOneOf(source.source_type, SOURCE_TYPES)) return null;
  const supports = Array.isArray(source.supports)
    ? source.supports.filter((item): item is string => typeof item === "string")
    : [];
  return {
    id,
    url,
    archive_url: asNullableString(source.archive_url),
    publisher,
    title,
    published_at: asNullableString(source.published_at),
    source_type: source.source_type as SourceType,
    language: asNullableString(source.language),
    supports,
  };
}

export function parseIncidentFeature(value: unknown): IncidentFeature | null {
  if (!value || typeof value !== "object") return null;
  const feature = value as Record<string, unknown>;
  if (feature.type !== "Feature") return null;
  const geometry = feature.geometry as Record<string, unknown> | undefined;
  const coordinates = geometry?.coordinates;
  if (
    geometry?.type !== "Point" ||
    !Array.isArray(coordinates) ||
    typeof coordinates[0] !== "number" ||
    typeof coordinates[1] !== "number"
  ) {
    return null;
  }
  const props = feature.properties as Record<string, unknown> | undefined;
  if (!props) return null;

  const id = asString(props.id) ?? asString(feature.id);
  const churchId = asString(props.church_id);
  const churchName = asString(props.church_name);
  const country = asString(props.country_iso2);
  const incidentDate = asString(props.incident_date);
  const description = asString(props.description);
  if (!id || !churchId || !churchName || !country || !incidentDate || !description) {
    return null;
  }
  if (!isOneOf(props.incident_type, INCIDENT_TYPES)) return null;
  if (!isOneOf(props.cause, CAUSES)) return null;
  if (props.cause === "accidental" && !accidentalAllowed(props.incident_type)) return null;
  if (!isOneOf(props.severity, SEVERITIES)) return null;
  if (!isOneOf(props.outcome, OUTCOMES)) return null;
  if (!isOneOf(props.location_precision, LOCATION_PRECISIONS)) return null;
  if (!isOneOf(props.date_precision, DATE_PRECISIONS)) return null;

  const sources = Array.isArray(props.sources)
    ? props.sources.map(parseSource).filter((source): source is IncidentSource => source !== null)
    : [];

  return {
    type: "Feature",
    id,
    geometry: {
      type: "Point",
      coordinates: [coordinates[0], coordinates[1]],
    },
    properties: {
      id,
      church_id: churchId,
      church_name: churchName,
      denomination: asNullableString(props.denomination),
      country_iso2: country,
      region: asNullableString(props.region),
      city: asNullableString(props.city),
      location_precision: props.location_precision as LocationPrecision,
      incident_date: incidentDate,
      date_precision: props.date_precision as DatePrecision,
      incident_type: props.incident_type as IncidentType,
      description,
      cause: props.cause as Cause,
      severity: props.severity as Severity,
      outcome: props.outcome as Outcome,
      outcome_as_of: asNullableString(props.outcome_as_of),
      data_notes: publicDataNotes(asNullableString(props.data_notes)),
      last_verified_at: asNullableString(props.last_verified_at),
      year_built: typeof props.year_built === "number" ? props.year_built : null,
      year_built_note: asNullableString(props.year_built_note),
      history_note: asNullableString(props.history_note),
      history_source_id: asNullableString(props.history_source_id),
      image: parseImage(props.image),
      sources,
    },
  };
}

export function parseIncidentCollection(value: unknown): IncidentCollection | null {
  if (!value || typeof value !== "object") return null;
  const collection = value as Record<string, unknown>;
  if (collection.type !== "FeatureCollection" || !Array.isArray(collection.features)) {
    return null;
  }
  const features = collection.features
    .map(parseIncidentFeature)
    .filter((feature): feature is IncidentFeature => feature !== null);
  return { type: "FeatureCollection", features };
}

export function hasHistory(feature: IncidentFeature): boolean {
  const props = feature.properties;
  return Boolean(props.year_built || props.year_built_note || props.history_note);
}
