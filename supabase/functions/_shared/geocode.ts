import { GEOCODE_TIMEOUT_MS, NOMINATIM_URL, USER_AGENT } from "./config.ts";
import { politeFetch } from "./http.ts";
import { selectAll, upsertRows, type DbClient } from "./runtime.ts";

export interface GeocodeHit {
  lat: number;
  lon: number;
  displayName: string;
}

export function geocodeKey(query: string): string {
  return query.trim().toLowerCase().replace(/\s+/g, " ");
}

export async function geocodePlace(
  client: DbClient,
  query: string,
  deadlineMs?: number,
): Promise<GeocodeHit | null> {
  const key = geocodeKey(query);
  if (!key) return null;
  const cached = await selectAll<{ lat: number | null; lon: number | null; display_name: string | null }>(
    client,
    "geocode_cache",
    `?query_key=eq.${encodeURIComponent(key)}&select=lat,lon,display_name&limit=1`,
  );
  if (cached[0]) {
    if (cached[0].lat == null || cached[0].lon == null) return null;
    return { lat: cached[0].lat, lon: cached[0].lon, displayName: cached[0].display_name ?? key };
  }
  const url = `${NOMINATIM_URL}?${new URLSearchParams({ q: query, format: "json", limit: "1" })}`;
  const response = await politeFetch(url, {
    headers: { "User-Agent": USER_AGENT, Accept: "application/json" },
  }, { minIntervalMs: 1100, timeoutMs: GEOCODE_TIMEOUT_MS, retries: 1, deadlineMs });
  let hit: GeocodeHit | null = null;
  if (response.ok) {
    const rows = await response.json() as Array<{ lat: string; lon: string; display_name: string }>;
    const first = rows[0];
    if (first) hit = { lat: Number(first.lat), lon: Number(first.lon), displayName: first.display_name };
  }
  await upsertRows(client, "geocode_cache", [{
    query_key: key,
    query,
    lat: hit?.lat ?? null,
    lon: hit?.lon ?? null,
    display_name: hit?.displayName ?? null,
    cached_at: new Date().toISOString(),
  }], "query_key");
  return hit;
}
