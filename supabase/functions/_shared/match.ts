import {
  INCIDENT_DAY_WINDOW,
  MATCH_RADIUS_METERS,
  NAME_SIMILARITY_MIN,
} from "./config.ts";
import { jaccard, titleTokens } from "./cluster.ts";

export interface ChurchRecord {
  id: string;
  name: string;
  city?: string | null;
  lat: number;
  lon: number;
}

export interface IncidentRecord {
  id: string;
  church_id: string;
  incident_date: string;
}

export interface MatchInput {
  title: string;
  placeText?: string | null;
  lat?: number | null;
  lon?: number | null;
  publishedAt?: string | null;
}

export interface MatchResult {
  churchId: string | null;
  incidentId: string | null;
  distanceMeters: number | null;
  nameScore: number | null;
}

export function haversineMeters(
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number,
): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
  return 2 * 6371000 * Math.asin(Math.min(1, Math.sqrt(a)));
}

export function nameSimilarity(a: string, b: string): number {
  return jaccard(titleTokens(a), titleTokens(b));
}

function daysBetween(a: string, b: string): number {
  const left = Date.parse(a);
  const right = Date.parse(b);
  if (Number.isNaN(left) || Number.isNaN(right)) return Number.POSITIVE_INFINITY;
  return Math.abs(left - right) / 86400000;
}

export function matchChurchAndIncident(
  input: MatchInput,
  churches: ChurchRecord[],
  incidents: IncidentRecord[],
): MatchResult {
  let best: { church: ChurchRecord; distance: number; nameScore: number } | null = null;

  for (const church of churches) {
    const nameScore = Math.max(
      nameSimilarity(input.title, church.name),
      input.placeText ? nameSimilarity(input.placeText, `${church.name} ${church.city ?? ""}`) : 0,
    );
    let distance = Number.POSITIVE_INFINITY;
    if (input.lat != null && input.lon != null) {
      distance = haversineMeters(input.lat, input.lon, church.lat, church.lon);
    }
    const withinRadius = distance <= MATCH_RADIUS_METERS;
    const nameHit = nameScore >= NAME_SIMILARITY_MIN;
    if (!withinRadius && !nameHit) continue;
    if (input.lat != null && input.lon != null && !withinRadius && nameScore < 0.6) continue;
    if (!best || distance < best.distance || (distance === best.distance && nameScore > best.nameScore)) {
      best = { church, distance: Number.isFinite(distance) ? distance : 0, nameScore };
    }
  }

  if (!best) {
    return { churchId: null, incidentId: null, distanceMeters: null, nameScore: null };
  }

  let incidentId: string | null = null;
  if (input.publishedAt) {
    const nearby = incidents
      .filter((incident) => incident.church_id === best!.church.id)
      .filter((incident) => daysBetween(incident.incident_date, input.publishedAt!) <= INCIDENT_DAY_WINDOW)
      .sort((a, b) => daysBetween(a.incident_date, input.publishedAt!) - daysBetween(b.incident_date, input.publishedAt!));
    incidentId = nearby[0]?.id ?? null;
  }

  return {
    churchId: best.church.id,
    incidentId,
    distanceMeters: best.distance,
    nameScore: best.nameScore,
  };
}
