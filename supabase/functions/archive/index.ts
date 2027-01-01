import { USER_AGENT } from "../_shared/config.ts";
import { politeFetch } from "../_shared/http.ts";
import {
  authorizeCron,
  continueFunction,
  deadline,
  edgeEnv,
  patchRows,
  isSkippedRun,
  resumeOrStart,
  saveCursor,
  selectAll,
  timeLeft,
} from "../_shared/runtime.ts";

async function lookupArchive(url: string): Promise<string | null> {
  const response = await politeFetch(
    `https://archive.org/wayback/available?url=${encodeURIComponent(url)}`,
    { headers: { "User-Agent": USER_AGENT } },
    { minIntervalMs: 1000, timeoutMs: 20000 },
  );
  if (!response.ok) return null;
  const body = await response.json() as { archived_snapshots?: { closest?: { available?: boolean; url?: string } } };
  const closest = body.archived_snapshots?.closest;
  if (closest?.available && closest.url) return closest.url.replace(/^http:/, "https:");
  return null;
}

Deno.serve(async (req) => {
  const env = edgeEnv();
  const client = { url: env.url, key: env.serviceRoleKey };
  if (!(await authorizeCron(req, client))) {
    return new Response("unauthorized", { status: 401 });
  }

  const claimed = await resumeOrStart(client, "archive", req);
  if (isSkippedRun(claimed)) {
    return Response.json({ ok: true, status: "skipped" });
  }
  const run = claimed;
  const sources = await selectAll<{ id: string; url: string }>(
    client,
    "sources",
    "?archive_url=is.null&select=id,url&order=id",
  );
  let index = Number(run.cursor?.index ?? 0);
  let written = run.items_written;
  const until = deadline();

  while (index < sources.length && timeLeft(until)) {
    const source = sources[index]!;
    let archiveUrl = await lookupArchive(source.url);
    if (!archiveUrl && timeLeft(until)) {
      await politeFetch(`https://web.archive.org/save/${source.url}`, {
        headers: { "User-Agent": USER_AGENT },
        redirect: "follow",
      }, { minIntervalMs: 15000, timeoutMs: 40000, retries: 2 });
      archiveUrl = await lookupArchive(source.url);
    }
    if (archiveUrl) {
      await patchRows(client, "sources", `?id=eq.${encodeURIComponent(source.id)}&archive_url=is.null`, {
        archive_url: archiveUrl,
      });
      written += 1;
    }
    index += 1;
  }

  const done = index >= sources.length;
  await saveCursor(client, run, { index }, sources.length, written, done, done
    ? `Archived ${written} sources.`
    : `Archive paused at source ${index} of ${sources.length}.`);
  if (!done) await continueFunction("archive", req.headers.get("x-cron-token") ?? "", client);
  return Response.json({ ok: true, done, index, written });
});
