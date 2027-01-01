import { parseIncidentCollection } from "./validate";
import type { DataOrigin, IncidentCollection, IncidentSource } from "./types";

export type LoadedIncidents = {
  collection: IncidentCollection;
  origin: DataOrigin;
  savedAt: string | null;
};

const LIVE_TIMEOUT_MS = 8000;

function supabaseConfig(): { url: string; key: string } | null {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if (!url || !key) return null;
  return { url: url.replace(/\/$/, ""), key };
}

function timeoutSignal(ms: number): AbortSignal {
  return AbortSignal.timeout(ms);
}

async function fetchJson(url: string, init?: RequestInit): Promise<unknown> {
  const response = await fetch(url, init);
  if (!response.ok) {
    throw new Error(`Request failed: ${response.status}`);
  }
  return response.json();
}

function snapshotSavedAt(raw: unknown, collection: IncidentCollection): string | null {
  if (raw && typeof raw === "object" && "generated_at" in raw) {
    const generated = (raw as { generated_at?: unknown }).generated_at;
    if (typeof generated === "string" && generated.trim()) return generated;
  }
  const dates = collection.features
    .flatMap((feature) => [
      feature.properties.last_verified_at,
      feature.properties.outcome_as_of,
      feature.properties.incident_date,
    ])
    .filter((value): value is string => Boolean(value))
    .sort();
  return dates.at(-1) ?? null;
}

async function loadSnapshot(): Promise<LoadedIncidents> {
  const raw = await fetchJson("/data/incidents.geojson", {
    signal: timeoutSignal(LIVE_TIMEOUT_MS),
  });
  const collection = parseIncidentCollection(raw);
  if (!collection) {
    throw new Error("Snapshot is not a valid incident collection");
  }
  return { collection, origin: "snapshot", savedAt: snapshotSavedAt(raw, collection) };
}

async function attachSources(
  collection: IncidentCollection,
  url: string,
  key: string,
): Promise<IncidentCollection> {
  const missing = collection.features.some((feature) => feature.properties.sources.length === 0);
  if (!missing) {
    return collection;
  }

  const headers = {
    apikey: key,
    Authorization: `Bearer ${key}`,
  };

  const links = (await fetchJson(
    `${url}/rest/v1/incident_sources?select=incident_id,source_id,supports,sources(id,url,archive_url,publisher,title,published_at,source_type,language)`,
    { headers, signal: timeoutSignal(LIVE_TIMEOUT_MS) },
  )) as Array<{
    incident_id: string;
    source_id: string;
    supports: string[];
    sources: Omit<IncidentSource, "supports"> | null;
  }>;

  const byIncident = new Map<string, IncidentSource[]>();
  for (const link of links) {
    if (!link.sources) continue;
    const list = byIncident.get(link.incident_id) ?? [];
    list.push({ ...link.sources, supports: link.supports ?? [] });
    byIncident.set(link.incident_id, list);
  }

  return {
    type: "FeatureCollection",
    features: collection.features.map((feature) => ({
      ...feature,
      properties: {
        ...feature.properties,
        sources: byIncident.get(feature.properties.id) ?? feature.properties.sources,
      },
    })),
  };
}

async function loadLive(): Promise<IncidentCollection | null> {
  const config = supabaseConfig();
  if (!config) return null;

  const data = await fetchJson(`${config.url}/rest/v1/rpc/public_incidents_geojson`, {
    method: "POST",
    headers: {
      apikey: config.key,
      Authorization: `Bearer ${config.key}`,
      "Content-Type": "application/json",
    },
    body: "{}",
    signal: timeoutSignal(LIVE_TIMEOUT_MS),
  });

  const collection = parseIncidentCollection(data);
  if (!collection) {
    throw new Error("Live incident payload was not valid");
  }
  return attachSources(collection, config.url, config.key);
}

export async function loadIncidents(): Promise<LoadedIncidents> {
  try {
    const live = await loadLive();
    if (live && live.features.length > 0) {
      return { collection: live, origin: "live", savedAt: null };
    }
  } catch {
    // Fall through to the build-time snapshot.
  }

  return loadSnapshot();
}

export function formatSavedDataDate(savedAt: string | null): string {
  if (!savedAt) return "an earlier build";
  const date = new Date(savedAt);
  if (Number.isNaN(date.getTime())) {
    return savedAt.slice(0, 10);
  }
  return date.toLocaleDateString("en-GB", {
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  });
}
