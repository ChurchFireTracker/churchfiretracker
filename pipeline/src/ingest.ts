import { GDELT_URL } from "./config.ts";
import { assignClusters } from "./cluster.ts";
import { geocodePlace, MemoryGeocodeCache, type GeocodeCache } from "./geocode.ts";
import { resolveGoogleNewsUrl } from "./gnews.ts";
import { politeFetch } from "./http.ts";
import { matchChurchAndIncident, type ChurchRecord, type IncidentRecord } from "./match.ts";
import { extractPlace } from "./place.ts";
import { LANGUAGE_EDITIONS, gdeltQuery, googleNewsUrl } from "./queries.ts";
import { parseRss } from "./rss.ts";
import { scoreCandidate } from "./score.ts";
import { ewktPoint, patchRows, selectAll, upsertRows, type SupabaseClient } from "./supabase.ts";
import {
  isSyndicationDuplicate,
  storedNormalizedTitle,
  syndicationWindowStart,
  withNormalizedTitle,
} from "./title-dedupe.ts";
import { isGoogleNewsUrl, normalizeUrl, urlHash } from "./url.ts";

export interface RawHit {
  url: string;
  title: string;
  snippet: string | null;
  language: string | null;
  publishedAt: string | null;
  outlet: string | null;
  feed: string;
  query: string;
  countryHint?: string | null;
}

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
  lat: number | null;
  lon: number | null;
  matched_church_id: string | null;
  matched_incident_id: string | null;
  cluster_key: string;
  relevance_score: number;
  status: "new" | "duplicate";
}

interface GdeltArticle {
  url?: string;
  title?: string;
  seendate?: string;
  domain?: string;
  language?: string;
  sourcecountry?: string;
}

export async function fetchGdelt(dryRunLog: string[]): Promise<RawHit[]> {
  const hits: RawHit[] = [];
  for (const edition of LANGUAGE_EDITIONS) {
    const query = gdeltQuery(edition);
    const params = new URLSearchParams({
      query,
      mode: "artlist",
      format: "json",
      maxrecords: "75",
      timespan: "6h",
      sort: "datedesc",
    });
    let response: Response;
    try {
      response = await politeFetch(`${GDELT_URL}?${params.toString()}`, {}, {
        minIntervalMs: 8000,
        timeoutMs: 45000,
        retries: 3,
      });
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      dryRunLog.push(`GDELT ${edition.lang}: ${message}`);
      console.log(`GDELT ${edition.lang}: ${message}`);
      continue;
    }
    const text = await response.text();
    if (!response.ok || text.startsWith("Please limit")) {
      dryRunLog.push(`GDELT ${edition.lang}: HTTP ${response.status}`);
      console.log(`GDELT ${edition.lang}: HTTP ${response.status}`);
      continue;
    }
    let articles: GdeltArticle[] = [];
    try {
      articles = (JSON.parse(text) as { articles?: GdeltArticle[] }).articles ?? [];
    } catch {
      dryRunLog.push(`GDELT ${edition.lang}: non-JSON response`);
      continue;
    }
    console.log(`GDELT ${edition.lang}: ${articles.length} articles`);
    for (const article of articles) {
      if (!article.url || !article.title) continue;
      hits.push({
        url: article.url,
        title: article.title,
        snippet: null,
        language: edition.lang,
        publishedAt: parseGdeltDate(article.seendate),
        outlet: article.domain ?? null,
        feed: "gdelt",
        query,
        countryHint: article.sourcecountry ?? null,
      });
    }
  }
  return hits;
}

function parseGdeltDate(value?: string): string | null {
  if (!value) return null;
  const match = value.match(/^(\d{4})(\d{2})(\d{2})T?(\d{2})?(\d{2})?(\d{2})?/);
  if (!match) return null;
  return `${match[1]}-${match[2]}-${match[3]}T${match[4] ?? "00"}:${match[5] ?? "00"}:${match[6] ?? "00"}Z`;
}

export async function fetchGoogleNews(): Promise<RawHit[]> {
  const hits: RawHit[] = [];
  for (const edition of LANGUAGE_EDITIONS) {
    for (const query of Object.values(edition.topics)) {
      let response: Response;
      try {
        response = await politeFetch(googleNewsUrl(edition, query), {}, {
          minIntervalMs: 1200,
          timeoutMs: 25000,
        });
      } catch (error) {
        console.log(`Google News ${edition.lang} "${query}": ${error instanceof Error ? error.message : error}`);
        continue;
      }
      if (!response.ok) continue;
      const items = parseRss(await response.text());
      console.log(`Google News ${edition.lang} "${query}": ${items.length} items`);
      for (const item of items) {
        hits.push({
          url: item.link,
          title: item.title,
          snippet: item.snippet,
          language: edition.lang,
          publishedAt: item.publishedAt,
          outlet: item.outlet,
          feed: `gnews:${edition.lang}`,
          query,
        });
      }
    }
  }
  return hits;
}

export async function buildCandidates(
  hits: RawHit[],
  options: {
    cache: GeocodeCache;
    churches: ChurchRecord[];
    incidents: IncidentRecord[];
    resolveNews?: boolean;
    geocode?: boolean;
  },
): Promise<CandidateDraft[]> {
  const seen = new Set<string>();
  const scored: Array<RawHit & { score: number; type: string | null; place: string | null }> = [];

  for (const hit of hits) {
    const scoredHit = scoreCandidate({ title: hit.title, snippet: hit.snippet, language: hit.language });
    if (!scoredHit.keep) continue;

    let url = hit.url;
    if (options.resolveNews && isGoogleNewsUrl(url)) {
      url = await resolveGoogleNewsUrl(url);
    }
    let normalized: string;
    try {
      normalized = normalizeUrl(url);
    } catch {
      continue;
    }
    const hash = urlHash(normalized);
    if (seen.has(hash)) continue;
    seen.add(hash);

    scored.push({
      ...hit,
      url: normalized,
      score: scoredHit.score,
      type: scoredHit.detectedIncidentType,
      place: extractPlace(hit.title, hit.snippet, hit.countryHint),
    });
  }

  const clustered = assignClusters(scored.map((item) => ({
    ...item,
    publishedAt: item.publishedAt,
    placeText: item.place,
  })));

  const drafts: CandidateDraft[] = [];
  for (const item of clustered) {
    let lat: number | null = null;
    let lon: number | null = null;
    if (options.geocode !== false && item.place) {
      const geo = await geocodePlace(item.place, options.cache);
      if (geo) {
        lat = geo.lat;
        lon = geo.lon;
      }
    }
    const matched = matchChurchAndIncident(
      {
        title: item.title,
        placeText: item.place,
        lat,
        lon,
        publishedAt: item.publishedAt,
      },
      options.churches,
      options.incidents,
    );
    drafts.push({
      url: item.url,
      url_hash: urlHash(item.url),
      title: item.title,
      snippet: item.snippet,
      language: item.language,
      published_at: item.publishedAt,
      outlet: item.outlet,
      feed: item.feed,
      query: item.query,
      detected_incident_type: item.type,
      place_text: item.place,
      location: lat != null && lon != null ? ewktPoint(lon, lat) : null,
      lat,
      lon,
      matched_church_id: matched.churchId,
      matched_incident_id: matched.incidentId,
      cluster_key: item.clusterKey,
      relevance_score: item.score,
      status: item.duplicate ? "duplicate" : "new",
    });
  }
  return drafts.sort((a, b) => b.relevance_score - a.relevance_score);
}

export async function loadMatchCatalog(client: SupabaseClient): Promise<{
  churches: ChurchRecord[];
  incidents: IncidentRecord[];
}> {
  const churchesRaw = await selectAll<{
    id: string;
    name: string;
    city: string | null;
    location: unknown;
  }>(client, "churches", "?select=id,name,city,location");
  const incidents = await selectAll<IncidentRecord>(
    client,
    "incidents",
    "?select=id,church_id,incident_date",
  );
  const churches: ChurchRecord[] = [];
  for (const church of churchesRaw) {
    const point = parsePoint(church.location);
    if (!point) continue;
    churches.push({ id: church.id, name: church.name, city: church.city, lat: point.lat, lon: point.lon });
  }
  return { churches, incidents };
}

export async function loadPublicMatchCatalog(client: SupabaseClient): Promise<{
  churches: ChurchRecord[];
  incidents: IncidentRecord[];
}> {
  const geo = await (await fetch(`${client.url}/rest/v1/rpc/public_incidents_geojson`, {
    method: "POST",
    headers: {
      apikey: client.key,
      Authorization: `Bearer ${client.key}`,
      "Content-Type": "application/json",
    },
    body: "{}",
  })).json() as {
    features?: Array<{
      geometry?: { coordinates?: [number, number] };
      properties?: { church_id?: string; church_name?: string; city?: string; id?: string; incident_date?: string };
    }>;
  };
  const churches = new Map<string, ChurchRecord>();
  const incidents: IncidentRecord[] = [];
  for (const feature of geo.features ?? []) {
    const props = feature.properties ?? {};
    const coords = feature.geometry?.coordinates;
    if (props.church_id && props.church_name && coords) {
      churches.set(props.church_id, {
        id: props.church_id,
        name: props.church_name,
        city: props.city ?? null,
        lon: coords[0],
        lat: coords[1],
      });
    }
    if (props.id && props.church_id && props.incident_date) {
      incidents.push({ id: props.id, church_id: props.church_id, incident_date: props.incident_date });
    }
  }
  return { churches: [...churches.values()], incidents };
}

function parsePoint(location: unknown): { lat: number; lon: number } | null {
  if (!location) return null;
  if (typeof location === "object" && location !== null && "coordinates" in location) {
    const coords = (location as { coordinates: number[] }).coordinates;
    if (coords?.length >= 2) return { lon: coords[0]!, lat: coords[1]! };
  }
  if (typeof location === "string") {
    const match = location.match(/POINT\(([-\d.]+) ([-\d.]+)\)/);
    if (match) return { lon: Number(match[1]), lat: Number(match[2]) };
  }
  return null;
}

export async function upsertCandidates(
  client: SupabaseClient,
  drafts: Array<CandidateDraft & { refs?: unknown }>,
): Promise<number> {
  if (drafts.length === 0) return 0;
  const existing = await selectAll<{ url_hash: string; status: string }>(
    client,
    "candidates",
    "?select=url_hash,status",
  );
  const recent = await selectAll<{ title: string | null; refs: Record<string, unknown> | null }>(
    client,
    "candidates",
    `?select=title,refs&first_seen_at=gte.${encodeURIComponent(syndicationWindowStart())}`,
  );
  const known = new Map(existing.map((row) => [row.url_hash, row.status]));
  const knownTitles = new Set<string>();
  for (const row of recent) {
    const normalized = storedNormalizedTitle(row.title, row.refs);
    if (normalized) knownTitles.add(normalized);
  }
  const inserts = drafts
    .filter((draft) => !known.has(draft.url_hash))
    .map(({ lat: _lat, lon: _lon, ...row }) => {
      const duplicate = isSyndicationDuplicate(row.title, knownTitles);
      const refs = withNormalizedTitle(
        row.refs && typeof row.refs === "object" ? row.refs as Record<string, unknown> : null,
        row.title,
      );
      const normalized = typeof refs.normalized_title === "string" ? refs.normalized_title : "";
      if (normalized) knownTitles.add(normalized);
      return {
        ...row,
        refs,
        status: duplicate ? "duplicate" as const : row.status,
      };
    });
  await upsertRows(client, "candidates", inserts, "url_hash");

  for (const draft of drafts) {
    if (known.get(draft.url_hash) !== "new") continue;
    const { lat: _lat, lon: _lon, status: _status, ...row } = draft;
    await patchRows(client, "candidates", `?url_hash=eq.${draft.url_hash}&status=eq.new`, row);
  }
  return inserts.length;
}

export function memoryCache(): MemoryGeocodeCache {
  return new MemoryGeocodeCache();
}
