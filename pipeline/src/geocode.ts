import { NOMINATIM_URL, USER_AGENT } from "./config.ts";
import { politeFetch } from "./http.ts";

export interface GeocodeHit {
  lat: number;
  lon: number;
  displayName: string;
}

export interface GeocodeCache {
  get(key: string): Promise<GeocodeHit | null | undefined>;
  set(key: string, query: string, hit: GeocodeHit | null): Promise<void>;
}

export function geocodeKey(query: string): string {
  return query.trim().toLowerCase().replace(/\s+/g, " ");
}

export class MemoryGeocodeCache implements GeocodeCache {
  private readonly store = new Map<string, GeocodeHit | null>();
  async get(key: string): Promise<GeocodeHit | null | undefined> {
    return this.store.has(key) ? this.store.get(key)! : undefined;
  }
  async set(key: string, _query: string, hit: GeocodeHit | null): Promise<void> {
    this.store.set(key, hit);
  }
}

export async function geocodePlace(
  query: string,
  cache: GeocodeCache,
  fetchImpl?: typeof fetch,
): Promise<GeocodeHit | null> {
  const options = fetchImpl
    ? { minIntervalMs: 1100, timeoutMs: 6000, retries: 1, fetchImpl }
    : { minIntervalMs: 1100, timeoutMs: 6000, retries: 1 };
  const key = geocodeKey(query);
  if (!key) return null;
  const cached = await cache.get(key);
  if (cached !== undefined) return cached;

  const url = `${NOMINATIM_URL}?${new URLSearchParams({
    q: query,
    format: "json",
    limit: "1",
  }).toString()}`;
  const response = await politeFetch(url, {
    headers: { "User-Agent": USER_AGENT, Accept: "application/json" },
  }, options);
  if (!response.ok) {
    await cache.set(key, query, null);
    return null;
  }
  const rows = (await response.json()) as Array<{ lat: string; lon: string; display_name: string }>;
  const first = rows[0];
  const hit = first
    ? { lat: Number(first.lat), lon: Number(first.lon), displayName: first.display_name }
    : null;
  await cache.set(key, query, hit);
  return hit;
}
