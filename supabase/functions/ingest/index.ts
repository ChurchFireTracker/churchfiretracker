import { assignClusters } from "../_shared/cluster.ts";
import { ewktPoint, type CandidateDraft } from "../_shared/candidates.ts";
import { loadMatchCatalog } from "../_shared/catalog.ts";
import { GDELT_URL } from "../_shared/config.ts";
import { geocodePlace } from "../_shared/geocode.ts";
import { resolveGoogleNewsUrl } from "../_shared/gnews.ts";
import { politeFetch } from "../_shared/http.ts";
import { matchChurchAndIncident } from "../_shared/match.ts";
import { extractPlace } from "../_shared/place.ts";
import { LANGUAGE_EDITIONS, gdeltQuery, googleNewsUrl } from "../_shared/queries.ts";
import { parseRss } from "../_shared/rss.ts";
import {
  authorizeCron,
  continueFunction,
  deadline,
  edgeEnv,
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

interface FeedTask {
  kind: "gdelt" | "gnews";
  lang: string;
  query: string;
  url: string;
}

function feedTasks(): FeedTask[] {
  const tasks: FeedTask[] = [];
  for (const edition of LANGUAGE_EDITIONS) {
    const query = gdeltQuery(edition);
    const params = new URLSearchParams({
      query,
      mode: "artlist",
      format: "json",
      maxrecords: "50",
      timespan: "6h",
      sort: "datedesc",
    });
    tasks.push({ kind: "gdelt", lang: edition.lang, query, url: `${GDELT_URL}?${params}` });
  }
  for (const edition of LANGUAGE_EDITIONS) {
    for (const query of Object.values(edition.topics)) {
      tasks.push({ kind: "gnews", lang: edition.lang, query, url: googleNewsUrl(edition, query) });
    }
  }
  return tasks;
}

async function fetchFeed(task: FeedTask): Promise<Array<{
  url: string;
  title: string;
  snippet: string | null;
  publishedAt: string | null;
  outlet: string | null;
  countryHint: string | null;
}>> {
  try {
    const response = await politeFetch(task.url, {}, {
      minIntervalMs: task.kind === "gdelt" ? 8000 : 1200,
      timeoutMs: 25000,
      retries: 2,
    });
    if (!response.ok) return [];
    if (task.kind === "gnews") {
      return parseRss(await response.text()).map((item) => ({
        url: item.link,
        title: item.title,
        snippet: item.snippet,
        publishedAt: item.publishedAt,
        outlet: item.outlet,
        countryHint: null,
      }));
    }
    const text = await response.text();
    const articles = (JSON.parse(text) as { articles?: Array<Record<string, string>> }).articles ?? [];
    return articles.filter((article) => article.url && article.title).map((article) => ({
      url: article.url!,
      title: article.title!,
      snippet: null,
      publishedAt: article.seendate ?? null,
      outlet: article.domain ?? null,
      countryHint: article.sourcecountry ?? null,
    }));
  } catch {
    return [];
  }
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

  const run = await resumeOrStart(client, "ingest");
  const tasks = feedTasks();
  let feedIndex = Number(run.cursor?.feedIndex ?? 0);
  let hitIndex = Number(run.cursor?.hitIndex ?? 0);
  let seen = run.items_seen;
  let written = run.items_written;
  const until = deadline();
  const catalog = await loadMatchCatalog(client);
  const existingHashes = await selectAll<{ url_hash: string }>(client, "candidates", "?select=url_hash");
  const knownHashes = new Set(existingHashes.map((row) => row.url_hash));
  const knownTitles = await loadRecentNormalizedTitles(client);

  while (feedIndex < tasks.length && timeLeft(until)) {
    const task = tasks[feedIndex]!;
    const hits = await fetchFeed(task);
    if (hitIndex === 0) seen += hits.length;
    const drafts: CandidateDraft[] = [];
    let pausedMidFeed = false;
    while (hitIndex < hits.length) {
      if (!timeLeft(until)) {
        pausedMidFeed = true;
        break;
      }
      const hit = hits[hitIndex]!;
      hitIndex += 1;
      const scored = scoreCandidate({ title: hit.title, snippet: hit.snippet, language: task.lang });
      if (!scored.keep) continue;
      let url = hit.url;
      if (isGoogleNewsUrl(url)) url = await resolveGoogleNewsUrl(url);
      let normalized: string;
      try {
        normalized = normalizeUrl(url);
      } catch {
        continue;
      }
      const place = extractPlace(hit.title, hit.snippet, hit.countryHint);
      const geo = place ? await geocodePlace(client, place) : null;
      const matched = matchChurchAndIncident({
        title: hit.title,
        placeText: place,
        lat: geo?.lat ?? null,
        lon: geo?.lon ?? null,
        publishedAt: hit.publishedAt,
      }, catalog.churches, catalog.incidents);
      drafts.push({
        url: normalized,
        url_hash: urlHash(normalized),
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
      // Save progress inside this feed so the next invocation resumes here
      // instead of restarting a feed that cannot finish within the time budget.
      await saveCursor(client, run, { feedIndex, hitIndex }, seen, written, false,
        `Ingest paused at feed ${feedIndex + 1} of ${tasks.length}, item ${hitIndex} of ${hits.length}.`);
      await continueFunction("ingest", req.headers.get("x-cron-token") ?? "", client);
      return Response.json({ ok: true, done: false, feedIndex, hitIndex, seen, written });
    }
    hitIndex = 0;
    feedIndex += 1;
  }

  const done = feedIndex >= tasks.length;
  await saveCursor(client, run, { feedIndex, hitIndex: 0 }, seen, written, done, done
    ? `Ingest finished after ${feedIndex} feeds.`
    : `Ingest paused at feed ${feedIndex} of ${tasks.length}.`);
  if (!done) {
    await continueFunction("ingest", req.headers.get("x-cron-token") ?? "", client);
  }
  return Response.json({ ok: true, done, feedIndex, seen, written });
});
