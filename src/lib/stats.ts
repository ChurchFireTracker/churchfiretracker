import { countryName } from "./countries";
import { incidentYear } from "./filters";
import { causeLabel, incidentTypeLabel, OUTCOME_LABELS, SEVERITY_LABELS } from "./labels";
import type { Cause, IncidentFeature, IncidentType, Outcome, Severity } from "./types";
import { CAUSES, INCIDENT_TYPES, OUTCOMES, SEVERITIES } from "./types";

export type CountRow = {
  key: string;
  label: string;
  count: number;
};

function countBy(
  features: IncidentFeature[],
  keyFn: (feature: IncidentFeature) => string,
): Map<string, number> {
  const counts = new Map<string, number>();
  for (const feature of features) {
    const key = keyFn(feature);
    counts.set(key, (counts.get(key) ?? 0) + 1);
  }
  return counts;
}

export function countsByYear(features: IncidentFeature[]): CountRow[] {
  const counts = countBy(features, (feature) => String(incidentYear(feature)));
  return [...counts.entries()]
    .sort((a, b) => Number(a[0]) - Number(b[0]))
    .map(([key, count]) => ({ key, label: key, count }));
}

export function countsByCountry(features: IncidentFeature[]): CountRow[] {
  const counts = countBy(features, (feature) => feature.properties.country_iso2);
  return [...counts.entries()]
    .map(([key, count]) => ({ key, label: countryName(key), count }))
    .sort((a, b) => b.count - a.count || a.label.localeCompare(b.label));
}

export function countsByType(features: IncidentFeature[]): CountRow[] {
  const counts = countBy(features, (feature) => feature.properties.incident_type);
  return INCIDENT_TYPES.map((incidentType: IncidentType) => ({
    key: incidentType,
    label: incidentTypeLabel(incidentType),
    count: counts.get(incidentType) ?? 0,
  }));
}

export function countsByCause(features: IncidentFeature[]): CountRow[] {
  const counts = countBy(features, (feature) => feature.properties.cause);
  const types = new Set(features.map((feature) => feature.properties.incident_type));
  const labelType = types.size === 1 ? [...types][0] : "";
  return CAUSES.map((cause: Cause) => ({
    key: cause,
    label: causeLabel(cause, labelType),
    count: counts.get(cause) ?? 0,
  }));
}

export function countsBySeverity(features: IncidentFeature[]): CountRow[] {
  const counts = countBy(features, (feature) => feature.properties.severity);
  return SEVERITIES.map((severity: Severity) => ({
    key: severity,
    label: SEVERITY_LABELS[severity],
    count: counts.get(severity) ?? 0,
  }));
}

export function countsByOutcome(features: IncidentFeature[]): CountRow[] {
  const counts = countBy(features, (feature) => feature.properties.outcome);
  return OUTCOMES.map((outcome: Outcome) => ({
    key: outcome,
    label: OUTCOME_LABELS[outcome],
    count: counts.get(outcome) ?? 0,
  }));
}
