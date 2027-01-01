import { loadMatchCatalog } from "../_shared/catalog.ts";
import {
  WIKIDATA_SPARQL_FALLBACK_URL,
  WIKIDATA_SPARQL_URL,
} from "../_shared/config.ts";
import { politeFetch } from "../_shared/http.ts";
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
} from "../_shared/runtime.ts";
import {
  hitsToCandidates,
  parseSparqlResults,
  wikidataQueries,
  type SparqlResponse,
  type WikidataHit,
} from "../_shared/wikidata.ts";

async function runSparql(query: string): Promise<SparqlResponse> {
  const endpoints = [WIKIDATA_SPARQL_URL, WIKIDATA_SPARQL_FALLBACK_URL];
  let lastError = "Wikidata SPARQL failed";
  for (const endpoint of endpoints) {
    try {
      const response = await politeFetch(endpoint, {
        method: "POST",
        headers: {
          Accept: "application/sparql-results+json",
          "Content-Type": "application/x-www-form-urlencoded",
        },
        body: new URLSearchParams({ query, format: "json" }),
      }, { minIntervalMs: 2000, timeoutMs: 40000, retries: 2 });
      if (!response.ok) {
        lastError = `HTTP ${response.status} from ${endpoint}`;
        continue;
      }
      return await response.json() as SparqlResponse;
    } catch (error) {
      lastError = error instanceof Error ? error.message : String(error);
    }
  }
  throw new Error(lastError);
}

Deno.serve(async (req) => {
  const env = edgeEnv();
  const client = { url: env.url, key: env.serviceRoleKey };
  if (!(await authorizeCron(req, client))) {
    return new Response("unauthorized", { status: 401 });
  }

  const claimed = await resumeOrStart(client, "wikidata", req);
  if (isSkippedRun(claimed)) {
    return Response.json({ ok: true, status: "skipped" });
  }
  const run = claimed;
  const queries = wikidataQueries();
  let queryIndex = Number(run.cursor?.queryIndex ?? 0);
  let hitIndex = Number(run.cursor?.hitIndex ?? 0);
  let hits = (run.cursor?.hits as WikidataHit[] | undefined) ?? [];
  let seen = run.items_seen;
  let written = run.items_written;
  const until = deadline();
  const catalog = await loadMatchCatalog(client);

  while (queryIndex < queries.length && timeLeft(until)) {
    const payload = await runSparql(queries[queryIndex]!);
    const parsed = parseSparqlResults(payload);
    const byQid = new Map(hits.map((hit) => [hit.qid, hit]));
    for (const hit of parsed) {
      const existing = byQid.get(hit.qid);
      if (!existing) byQid.set(hit.qid, hit);
      else {
        for (const ref of hit.refs) if (!existing.refs.includes(ref)) existing.refs.push(ref);
      }
    }
    hits = [...byQid.values()];
    queryIndex += 1;
    seen = hits.length;
  }

  const existing = await selectAll<{ url_hash: string }>(client, "candidates", "?select=url_hash");
  const known = new Set(existing.map((row) => row.url_hash));
  while (hitIndex < hits.length && timeLeft(until)) {
    const slice = hits.slice(hitIndex, hitIndex + 15);
    const drafts = hitsToCandidates(slice, catalog.churches, catalog.incidents)
      .filter((draft) => !known.has(draft.url_hash));
    await upsertRows(client, "candidates", drafts, "url_hash");
    written += drafts.length;
    hitIndex += slice.length;
  }

  const done = queryIndex >= queries.length && hitIndex >= hits.length;
  await saveCursor(
    client,
    run,
    { queryIndex, hitIndex, hits: done ? [] : hits },
    seen,
    written,
    done,
    done
      ? "Wikidata discovery finished. Wikipedia and Wikidata remain unpublished sources."
      : `Wikidata paused at query ${queryIndex}, hit ${hitIndex}.`,
  );
  if (!done) await continueFunction("wikidata", req.headers.get("x-cron-token") ?? "", client);
  return Response.json({ ok: true, done, queryIndex, hitIndex, seen, written });
});
