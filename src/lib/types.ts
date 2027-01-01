export const INCIDENT_TYPES = ["fire", "explosion", "vandalism", "break_in_theft"] as const;
export const CAUSES = [
  "confirmed_criminal",
  "suspected_criminal",
  "accidental",
  "undetermined",
] as const;
export const SEVERITIES = ["total_loss", "major_damage", "minor_damage"] as const;
export const OUTCOMES = [
  "arrested",
  "charged",
  "convicted",
  "acquitted",
  "charges_dropped",
  "no_charges",
  "unknown",
] as const;
export const LOCATION_PRECISIONS = ["exact", "approximate", "city"] as const;
export const DATE_PRECISIONS = ["day", "month", "year"] as const;
export const SOURCE_TYPES = [
  "news",
  "official_statement",
  "police_fire_record",
  "court_document",
] as const;
export const SUPPORT_FIELDS = [
  "description",
  "cause",
  "severity",
  "outcome",
  "date",
  "location",
  "history",
] as const;

export type IncidentType = (typeof INCIDENT_TYPES)[number];
export type Cause = (typeof CAUSES)[number];
export type Severity = (typeof SEVERITIES)[number];
export type Outcome = (typeof OUTCOMES)[number];
export type LocationPrecision = (typeof LOCATION_PRECISIONS)[number];
export type DatePrecision = (typeof DATE_PRECISIONS)[number];
export type SourceType = (typeof SOURCE_TYPES)[number];
export type SupportField = (typeof SUPPORT_FIELDS)[number];

export type ChurchImageKind = "commons" | "article_preview";

export type ChurchImage = {
  kind: ChurchImageKind;
  image_url: string;
  source_page_url: string;
  credit: string;
  license: string | null;
  license_url: string | null;
  width: number | null;
  height: number | null;
};

export type IncidentSource = {
  id: string;
  url: string;
  archive_url: string | null;
  publisher: string;
  title: string;
  published_at: string | null;
  source_type: SourceType;
  language: string | null;
  supports: string[];
};

export type IncidentProperties = {
  id: string;
  church_id: string;
  church_name: string;
  denomination: string | null;
  country_iso2: string;
  region: string | null;
  city: string | null;
  location_precision: LocationPrecision;
  incident_date: string;
  date_precision: DatePrecision;
  incident_type: IncidentType;
  description: string;
  cause: Cause;
  severity: Severity;
  outcome: Outcome;
  outcome_as_of: string | null;
  data_notes: string | null;
  last_verified_at: string | null;
  year_built: number | null;
  year_built_note: string | null;
  history_note: string | null;
  history_source_id: string | null;
  image: ChurchImage | null;
  sources: IncidentSource[];
};

export type IncidentFeature = {
  type: "Feature";
  id: string;
  geometry: {
    type: "Point";
    coordinates: [number, number];
  };
  properties: IncidentProperties;
};

export type IncidentCollection = {
  type: "FeatureCollection";
  features: IncidentFeature[];
};

export type Filters = {
  yearFrom: number;
  yearTo: number;
  country: string;
  incidentType: IncidentType | "";
  cause: Cause | "";
  severity: Severity | "";
  outcome: Outcome | "";
  query: string;
};

export type DataOrigin = "live" | "snapshot";
