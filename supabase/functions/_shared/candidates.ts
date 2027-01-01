export interface CandidateDraft {
  url: string;
  url_hash: string;
  title: string;
  snippet: string | null;
  language: string | null;
  published_at: string | null;
  outlet: string | null;
  feed: string;
  query: string;
  detected_incident_type: string | null;
  place_text: string | null;
  location: string | null;
  matched_church_id: string | null;
  matched_incident_id: string | null;
  cluster_key: string;
  relevance_score: number;
  status: "new" | "duplicate";
  refs?: Record<string, unknown>;
}

export function ewktPoint(lon: number, lat: number): string {
  return `SRID=4326;POINT(${lon} ${lat})`;
}
