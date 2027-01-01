import { assignClusters } from "../_shared/cluster.ts";
import { ewktPoint, type CandidateDraft } from "../_shared/candidates.ts";
import { loadMatchCatalog } from "../_shared/catalog.ts";
import { feedTasks, type FeedTask } from "../_shared/feeds.ts";
import { geocodePlace } from "../_shared/geocode.ts";
import { resolveGoogleNewsUrl } from "../_shared/gnews.ts";
import { isBudgetExhausted, politeFetch } from "../_shared/http.ts";
import { matchChurchAndIncident } from "../_shared/match.ts";
import { extractPlace } from "../_shared/place.ts";
import { parseRss } from "../_shared/rss.ts";
import { feedItemHash, resumeHitIndex } from "../_shared/resume.ts";
import {
  authorizeCron,
  continueFunction,
  deadline,
  edgeEnv,
  isSkippedRun,
  resumeOrStart,
  saveCursor,
  selectAll,
  timeLeft,
  upsertRows,
  type DbClient,
} from "../_shared/runtime.ts";
import { scoreCandidate } from "../_shared/score.ts";
import {
  isSyndicationDuplicate,
  storedNormalizedTitle,
  syndicationWindowStart,
  withNormalizedTitle,
} from "../_shared/title-dedupe.ts";
import { isGoogleNewsUrl, normalizeUrl, urlHash } from "../_shared/url.ts";

interface FeedHit {
  url: string;
  title: string;
  snippet: string | null;
  publishedAt: string | null;
  outlet: string | null;
  countryHint: string | null;
}

interface FeedResult {
  hits: FeedHit[];
  status: number | null;
  error: string | null;
  rateLimited: boolean;
}

interface IngestStats {
  failed_feeds: Array<{ feed: string; lang: string; query: string; status: number | null; error: string }>;
  gdelt_skipped: number;
  known_skipped: number;
}

function emptyStats(): IngestStats {
  return { failed_feeds: [], gdelt_skipped: 0, known_skipped: 0 };
}

function readStats(details: Record<string, unknown> | null | undefined): IngestStats {
  const stats = emptyStats();
  if (!details) return stats;
  if (Array.isArray(details.failed_feeds)) {
    stats.failed_feeds = details.failed_feeds as IngestStats["failed_feeds"];
  }
  stats.gdelt_skipped = Number(details.gdelt_skipped ?? 0) || 0;
  stats.known_skipped = Number(details.known_skipped ?? 0) || 0;
  return stats;
}

async function fetchFeed(task: FeedTask, until: number): Promise<FeedResult> {
  try {
    const response = await politeFetch(task.url, {}, {
      minIntervalMs: task.kind === "gdelt" ? 8000 : 1200,
      timeoutMs: 25000,
      retries: 2,
      deadlineMs: until,
    });
    if (!response.ok) {
      return {
        hits: [],
        status: response.status,
        error: `HTTP ${response.status}`,
        rateLimited: response.status === 429,
      };
    }
    if (task.kind === "gnews") {
      return {
        hits: parseRss(await response.text()).map((item) => ({
          url: item.link,
          title: item.title,
          snippet: item.snippet,
          publishedAt: item.publishedAt,
          outlet: item.outlet,
          countryHint: null,
        })),
        status: response.status,
        error: null,
        rateLimited: false,
      };
    }
    const text = await response.text();
    const articles = (JSON.parse(text) as { articles?: Array<Record<string, string>> }).articles ?? [];
    return {
      hits: articles.filter((article) => article.url && article.title).map((article) => ({
        url: article.url!,
        title: article.title!,
        snippet: null,
        publishedAt: article.seendate ?? null,
        outlet: article.domain ?? null,
        countryHint: article.sourcecountry ?? null,
      })),
      status: response.status,
      error: null,
      rateLimited: false,
    };
  } catch (error) {
    if (isBudgetExhausted(error)) throw error;
    return {
      hits: [],
      status: null,
      error: error instanceof Error ? error.message : String(error),
      rateLimited: false,
    };
  }
}

async function lookupKnownHashes(client: DbClient, hashes: string[]): Promise<Set<string>> {
  const known = new Set<string>();
  const unique = [...new Set(hashes.filter(Boolean))];
  for (let i = 0; i < unique.length; i += 50) {
    const chunk = unique.slice(i, i + 50);
    const rows = await selectAll<{ url_hash: string }>(
      client,
      "candidates",
      `?select=url_hash&url_hash=in.(${chunk.join(",")})`,
    );
    for (const row of rows) known.add(row.url_hash);
  }
  return known;
}

async function loadRecentNormalizedTitles(client: DbClient): Promise<Set<string>> {
  const recent = await selectAll<{ title: string | null; refs: Record<string, unknown> | null }>(
    client,
    "candidates",
    `?select=title,refs&first_seen_at=gte.${encodeURIComponent(syndicationWindowStart())}`,
  );
  const titles = new Set<string>();
  for (const row of recent) {
    const normalized = storedNormalizedTitle(row.title, row.refs);
    if (normalized) titles.add(normalized);
  }
  return titles;
}

async function upsertNew(
  client: DbClient,
  drafts: CandidateDraft[],
  knownHashes: Set<string>,
  knownTitles: Set<string>,
): Promise<number> {
  if (drafts.length === 0) return 0;
  const inserts: CandidateDraft[] = [];
  for (const draft of drafts) {
    if (knownHashes.has(draft.url_hash)) continue;
    const duplicate = isSyndicationDuplicate(draft.title, knownTitles);
    const refs = withNormalizedTitle(draft.refs, draft.title);
    inserts.push({
      ...draft,
      refs,
      status: duplicate ? "duplicate" : draft.status,
    });
    knownHashes.add(draft.url_hash);
    const normalized = typeof refs.normalized_title === "string" ? refs.normalized_title : "";
    if (normalized) knownTitles.add(normalized);
  }
  await upsertRows(client, "candidates", inserts, "url_hash");
  return inserts.length;
}

Deno.serve(async (req) => {
  const env = edgeEnv();
  const client = { url: env.url, key: env.serviceRoleKey };
  if (!(await authorizeCron(req, client))) {
    return new Response("unauthorized", { status: 401 });
  }

  const claimed = await resumeOrStart(client, "ingest", req);
  if (isSkippedRun(claimed)) {
    return Response.json({ ok: true, status: "skipped" });
  }
  const run = claimed;
  const tasks = feedTasks();
  let feedIndex = Number(run.cursor?.feedIndex ?? 0);
  let hitIndex = Number(run.cursor?.hitIndex ?? 0);
  let lastItemHash = typeof run.cursor?.lastItemHash === "string" ? run.cursor.lastItemHash : null;
  let seen = run.items_seen;
  let written = run.items_written;
  const stats = readStats(run.details);
  const until = deadline();
  const catalog = await loadMatchCatalog(client);
  const knownTitles = await loadRecentNormalizedTitles(client);
  const knownHashes = new Set<string>();
  let skipRemainingGdelt = Boolean(run.cursor?.skipRemainingGdelt);

  while (feedIndex < tasks.length && timeLeft(until)) {
    const task = tasks[feedIndex]!;
    if (task.kind === "gdelt" && skipRemainingGdelt) {
      stats.gdelt_skipped += 1;
      feedIndex += 1;
      hitIndex = 0;
      lastItemHash = null;
      continue;
    }

    let fetched;
    try {
      fetched = await fetchFeed(task, until);
    } catch (error) {
      if (!isBudgetExhausted(error)) throw error;
      await saveCursor(
        client,
        run,
        { feedIndex, hitIndex, lastItemHash, skipRemainingGdelt },
        seen,
        written,
        false,
        `Ingest paused at feed ${feedIndex + 1} of ${tasks.length} because the invocation budget was exhausted.`,
        stats as unknown as Record<string, unknown>,
      );
      await continueFunction("ingest", req.headers.get("x-cron-token") ?? "", client);
      return Response.json({ ok: true, done: false, feedIndex, hitIndex, seen, written, stats });
    }
    if (fetched.error) {
      stats.failed_feeds.push({
        feed: task.kind === "gdelt" ? "gdelt" : `gnews:${task.lang}`,
        lang: task.lang,
        query: task.query,
        status: fetched.status,
        error: fetched.error,
      });
      if (task.kind === "gdelt" && fetched.rateLimited) {
        skipRemainingGdelt = true;
      }
      feedIndex += 1;
      hitIndex = 0;
      lastItemHash = null;
      continue;
    }

    const hits = fetched.hits;
    const itemHashes = hits.map((hit) => feedItemHash(hit.url));
    if (hitIndex > 0 || lastItemHash) {
      hitIndex = resumeHitIndex(itemHashes, lastItemHash, hitIndex);
    }
    if (hitIndex === 0) seen += hits.length;

    const pendingHashes = itemHashes.slice(hitIndex);
    const knownInFeed = await lookupKnownHashes(client, pendingHashes);
    for (const hash of knownInFeed) knownHashes.add(hash);

    const drafts: CandidateDraft[] = [];
    let pausedMidFeed = false;
    while (hitIndex < hits.length) {
      if (!timeLeft(until)) {
        pausedMidFeed = true;
        break;
      }
      const hit = hits[hitIndex]!;
      const rawHash = itemHashes[hitIndex]!;
      hitIndex += 1;
      lastItemHash = rawHash;

      if (knownInFeed.has(rawHash) || knownHashes.has(rawHash)) {
        stats.known_skipped += 1;
        continue;
      }

      const scored = scoreCandidate({ title: hit.title, snippet: hit.snippet, language: task.lang });
      if (!scored.keep) continue;
      let url = hit.url;
      try {
        if (isGoogleNewsUrl(url)) url = await resolveGoogleNewsUrl(url, until);
      } catch (error) {
        if (!isBudgetExhausted(error)) throw error;
        hitIndex -= 1;
        lastItemHash = hitIndex > 0 ? itemHashes[hitIndex - 1]! : lastItemHash;
        pausedMidFeed = true;
        break;
      }
      let normalized: string;
      try {
        normalized = normalizeUrl(url);
      } catch {
        continue;
      }
      const resolvedHash = urlHash(normalized);
      if (knownHashes.has(resolvedHash)) {
        stats.known_skipped += 1;
        continue;
      }
      const already = await lookupKnownHashes(client, [resolvedHash]);
      if (already.has(resolvedHash)) {
        knownHashes.add(resolvedHash);
        stats.known_skipped += 1;
        continue;
      }

      const place = extractPlace(hit.title, hit.snippet, hit.countryHint);
      let geo = null;
      try {
        geo = place ? await geocodePlace(client, place, until) : null;
      } catch (error) {
        if (!isBudgetExhausted(error)) throw error;
        hitIndex -= 1;
        lastItemHash = hitIndex > 0 ? itemHashes[hitIndex - 1]! : lastItemHash;
        pausedMidFeed = true;
        break;
      }
      const matched = matchChurchAndIncident({
        title: hit.title,
        placeText: place,
        lat: geo?.lat ?? null,
        lon: geo?.lon ?? null,
        publishedAt: hit.publishedAt,
      }, catalog.churches, catalog.incidents);
      drafts.push({
        url: normalized,
        url_hash: resolvedHash,
        title: hit.title,
        snippet: hit.snippet,
        language: task.lang,
        published_at: hit.publishedAt,
        outlet: hit.outlet,
        feed: task.kind === "gdelt" ? "gdelt" : `gnews:${task.lang}`,
        query: task.query,
        detected_incident_type: scored.detectedIncidentType,
        place_text: place,
        location: geo ? ewktPoint(geo.lon, geo.lat) : null,
        matched_church_id: matched.churchId,
        matched_incident_id: matched.incidentId,
        cluster_key: assignClusters([{ title: hit.title, publishedAt: hit.publishedAt, placeText: place }])[0]!.clusterKey,
        relevance_score: scored.score,
        status: "new",
      });
    }
    written += await upsertNew(client, drafts, knownHashes, knownTitles);
    if (pausedMidFeed) {
      await saveCursor(
        client,
        run,
        { feedIndex, hitIndex, lastItemHash, skipRemainingGdelt },
        seen,
        written,
        false,
        `Ingest paused at feed ${feedIndex + 1} of ${tasks.length}, item ${hitIndex} of ${hits.length}.`,
        stats as unknown as Record<string, unknown>,
      );
      await continueFunction("ingest", req.headers.get("x-cron-token") ?? "", client);
      return Response.json({ ok: true, done: false, feedIndex, hitIndex, seen, written, stats });
    }
    hitIndex = 0;
    lastItemHash = null;
    feedIndex += 1;
  }

  const done = feedIndex >= tasks.length;
  await saveCursor(
    client,
    run,
    { feedIndex, hitIndex: 0, lastItemHash: null, skipRemainingGdelt },
    seen,
    written,
    done,
    done
      ? `Ingest finished after ${feedIndex} feeds.`
      : `Ingest paused at feed ${feedIndex} of ${tasks.length}.`,
    stats as unknown as Record<string, unknown>,
  );
  if (!done) {
    await continueFunction("ingest", req.headers.get("x-cron-token") ?? "", client);
  }
  return Response.json({ ok: true, done, feedIndex, seen, written, stats });
});
