import type { IncidentSource, SourceType } from "./types";

export type EvidenceTier = "court" | "investigators" | "official" | "news" | "none";

const RANK: Record<EvidenceTier, number> = {
  none: 0,
  news: 1,
  official: 2,
  investigators: 3,
  court: 4,
};

export const EVIDENCE_LABELS: Record<EvidenceTier, string> = {
  court: "Court record",
  investigators: "Investigators",
  official: "Official statement",
  news: "News only",
  none: "No linked source",
};

export function tierForType(sourceType: SourceType): EvidenceTier {
  if (sourceType === "court_document") return "court";
  if (sourceType === "police_fire_record") return "investigators";
  if (sourceType === "official_statement") return "official";
  return "news";
}

export function sourcesForField(sources: IncidentSource[], field: string): IncidentSource[] {
  return sources.filter((source) => source.supports.includes(field));
}

export function highestTier(sources: IncidentSource[]): EvidenceTier {
  let best: EvidenceTier = "none";
  for (const source of sources) {
    const tier = tierForType(source.source_type);
    if (RANK[tier] > RANK[best]) best = tier;
  }
  return best;
}

export function correctionUrl(incidentId: string, field?: string): string {
  const params = new URLSearchParams({
    template: "correction.yml",
    title: `Correction: ${incidentId}`,
    incident_id: incidentId,
  });
  if (field) params.set("field", field);
  return `https://github.com/ChurchFireTracker/churchfiretracker/issues/new?${params.toString()}`;
}
