import { currentYear } from "./format";
import type { Cause, Filters, IncidentFeature, IncidentType, Outcome, Severity } from "./types";
import { CAUSES, INCIDENT_TYPES, OUTCOMES, SEVERITIES } from "./types";
import { countryName } from "./countries";
import { causeLabel, incidentTypeLabel } from "./labels";

export const DEFAULT_YEAR_FROM = 2000;

export function defaultFilters(): Filters {
  return {
    yearFrom: DEFAULT_YEAR_FROM,
    yearTo: currentYear(),
    country: "",
    incidentType: "",
    cause: "",
    severity: "",
    outcome: "",
    query: "",
  };
}

function isIncidentType(value: string): value is IncidentType {
  return (INCIDENT_TYPES as readonly string[]).includes(value);
}

function isCause(value: string): value is Cause {
  return (CAUSES as readonly string[]).includes(value);
}

function isSeverity(value: string): value is Severity {
  return (SEVERITIES as readonly string[]).includes(value);
}

function isOutcome(value: string): value is Outcome {
  return (OUTCOMES as readonly string[]).includes(value);
}

export function filtersFromSearchParams(params: URLSearchParams): Filters {
  const defaults = defaultFilters();
  const yearFrom = Number(params.get("from") ?? defaults.yearFrom);
  const yearTo = Number(params.get("to") ?? defaults.yearTo);
  const incidentType = params.get("type") ?? "";
  const cause = params.get("cause") ?? "";
  const severity = params.get("severity") ?? "";
  const outcome = params.get("outcome") ?? "";

  return {
    yearFrom: Number.isFinite(yearFrom) ? yearFrom : defaults.yearFrom,
    yearTo: Number.isFinite(yearTo) ? yearTo : defaults.yearTo,
    country: (params.get("country") ?? "").toUpperCase(),
    incidentType: isIncidentType(incidentType) ? incidentType : "",
    cause: isCause(cause) ? cause : "",
    severity: isSeverity(severity) ? severity : "",
    outcome: isOutcome(outcome) ? outcome : "",
    query: params.get("q") ?? "",
  };
}

export function filtersToSearchParams(
  filters: Filters,
  incidentId?: string | null,
): URLSearchParams {
  const defaults = defaultFilters();
  const params = new URLSearchParams();
  if (filters.yearFrom !== defaults.yearFrom) params.set("from", String(filters.yearFrom));
  if (filters.yearTo !== defaults.yearTo) params.set("to", String(filters.yearTo));
  if (filters.country) params.set("country", filters.country);
  if (filters.incidentType) params.set("type", filters.incidentType);
  if (filters.cause) params.set("cause", filters.cause);
  if (filters.severity) params.set("severity", filters.severity);
  if (filters.outcome) params.set("outcome", filters.outcome);
  if (filters.query.trim()) params.set("q", filters.query.trim());
  if (incidentId) params.set("incident", incidentId);
  return params;
}

export function incidentYear(feature: IncidentFeature): number {
  return Number(feature.properties.incident_date.slice(0, 4));
}

export function matchesFilters(feature: IncidentFeature, filters: Filters): boolean {
  const props = feature.properties;
  const year = incidentYear(feature);
  if (year < filters.yearFrom || year > filters.yearTo) return false;
  if (filters.country && props.country_iso2 !== filters.country) return false;
  if (filters.incidentType && props.incident_type !== filters.incidentType) return false;
  if (filters.cause && props.cause !== filters.cause) return false;
  if (filters.severity && props.severity !== filters.severity) return false;
  if (filters.outcome && props.outcome !== filters.outcome) return false;

  const query = filters.query.trim().toLowerCase();
  if (!query) return true;

  const haystack = [
    props.church_name,
    props.city,
    props.region,
    props.country_iso2,
    countryName(props.country_iso2),
    props.denomination,
    props.incident_type,
    incidentTypeLabel(props.incident_type),
    causeLabel(props.cause, props.incident_type),
  ]
    .filter(Boolean)
    .join(" ")
    .toLowerCase();

  return haystack.includes(query);
}

export function filterIncidents(features: IncidentFeature[], filters: Filters): IncidentFeature[] {
  return features.filter((feature) => matchesFilters(feature, filters));
}

export function uniqueCountries(features: IncidentFeature[]): string[] {
  return [...new Set(features.map((feature) => feature.properties.country_iso2))].sort((a, b) =>
    countryName(a).localeCompare(countryName(b)),
  );
}
