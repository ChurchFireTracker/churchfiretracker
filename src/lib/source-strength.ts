import type { IncidentSource, SourceType } from "./types";

export const STRENGTH_FIELDS = [
  "description",
  "cause",
  "severity",
  "outcome",
  "date",
  "location",
] as const;

export type StrengthField = (typeof STRENGTH_FIELDS)[number];
export type SourceStrength = "court" | "official" | "news" | "none";

const RANK: Record<SourceStrength, number> = {
  none: 0,
  news: 1,
  official: 2,
  court: 3,
};

export function strengthForType(sourceType: SourceType): SourceStrength {
  if (sourceType === "court_document") return "court";
  if (sourceType === "official_statement" || sourceType === "police_fire_record") return "official";
  return "news";
}

export function fieldStrength(sources: IncidentSource[], field: string): SourceStrength {
  let best: SourceStrength = "none";
  for (const source of sources) {
    if (!source.supports.includes(field)) continue;
    const strength = strengthForType(source.source_type);
    if (RANK[strength] > RANK[best]) best = strength;
  }
  return best;
}

export function sourceStrengthRows(sources: IncidentSource[]): Array<{
  field: StrengthField;
  strength: SourceStrength;
}> {
  return STRENGTH_FIELDS.map((field) => ({
    field,
    strength: fieldStrength(sources, field),
  }));
}

export const STRENGTH_LABELS: Record<SourceStrength, string> = {
  court: "Court",
  official: "Official",
  news: "News",
  none: "No linked source",
};
