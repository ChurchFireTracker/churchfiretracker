import { isDryRun, publicSupabaseConfig, requireWriteSecrets } from "./config.ts";
import {
  buildCandidates,
  fetchGdelt,
  fetchGoogleNews,
  loadMatchCatalog,
  loadPublicMatchCatalog,
  memoryCache,
  upsertCandidates,
} from "./ingest.ts";
import { finishRun, skipMissingSecrets, startRun } from "./runs.ts";
import type { SupabaseClient } from "./supabase.ts";
import { type GeocodeCache, type GeocodeHit } from "./geocode.ts";
import { selectAll, upsertRows } from "./supabase.ts";

class DbGeocodeCache implements GeocodeCache {
  constructor(private readonly client: SupabaseClient) {}
  async get(key: string): Promise<GeocodeHit | null | undefined> {
    const rows = await selectAll<{ lat: number | null; lon: number | null; display_name: string | null }>(
      this.client,
      "geocode_cache",
      `?query_key=eq.${encodeURIComponent(key)}&select=lat,lon,display_name`,
    );
    const row = rows[0];
    if (!row) return undefined;
    if (row.lat == null || row.lon == null) return null;
    return { lat: row.lat, lon: row.lon, displayName: row.display_name ?? key };
  }
  async set(key: string, query: string, hit: GeocodeHit | null): Promise<void> {
    await upsertRows(this.client, "geocode_cache", [{
      query_key: key,
      query,
      lat: hit?.lat ?? null,
      lon: hit?.lon ?? null,
      display_name: hit?.displayName ?? null,
      cached_at: new Date().toISOString(),
    }], "query_key");
  }
}

async function main(): Promise<void> {
  const dryRun = isDryRun();
  const secrets = requireWriteSecrets();
  if (!dryRun && "missing" in secrets) {
    skipMissingSecrets("ingest", secrets.missing);
    return;
  }

  const writeClient = !dryRun && !("missing" in secrets)
    ? { url: secrets.supabaseUrl, key: secrets.serviceRoleKey }
    : null;
  const publicCfg = publicSupabaseConfig();
  const publicClient = { url: publicCfg.supabaseUrl, key: publicCfg.publishableKey };

  const runId = await startRun(writeClient, "ingest");
  try {
    const log: string[] = [];
    console.log("Fetching GDELT and Google News…");
    const [gdelt, gnews] = await Promise.all([fetchGdelt(log), fetchGoogleNews()]);
    console.log(`Fetched ${gdelt.length} GDELT hits and ${gnews.length} Google News hits.`);
    const catalog = writeClient
      ? await loadMatchCatalog(writeClient)
      : await loadPublicMatchCatalog(publicClient);
    const cache = writeClient ? new DbGeocodeCache(writeClient) : memoryCache();
    const drafts = await buildCandidates([...gdelt, ...gnews], {
      cache,
      churches: catalog.churches,
      incidents: catalog.incidents,
      resolveNews: true,
      geocode: true,
    });

    if (dryRun) {
      console.log(`Dry run: ${gdelt.length} GDELT hits, ${gnews.length} Google News hits, ${drafts.length} kept candidates.`);
      for (const line of log) console.log(line);
      console.log("Top 10 candidates:");
      for (const [index, draft] of drafts.slice(0, 10).entries()) {
        console.log(
          `${index + 1}. [${draft.relevance_score.toFixed(3)}] ${draft.detected_incident_type} | ${draft.title} | ${draft.place_text ?? "-"} | ${draft.url}`,
        );
      }
      await finishRun(writeClient, runId, {
        job: "ingest",
        status: "success",
        itemsSeen: gdelt.length + gnews.length,
        itemsWritten: 0,
        message: "Dry run completed without writing candidates.",
        details: { top: drafts.slice(0, 10) },
      });
      return;
    }

    const written = await upsertCandidates(writeClient!, drafts);
    await finishRun(writeClient, runId, {
      job: "ingest",
      status: "success",
      itemsSeen: gdelt.length + gnews.length,
      itemsWritten: written,
      message: `Upserted ${written} new candidates from ${drafts.length} kept hits.`,
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    await finishRun(writeClient, runId, {
      job: "ingest",
      status: "error",
      itemsSeen: 0,
      itemsWritten: 0,
      message,
    });
    throw error;
  }
}

await main();
