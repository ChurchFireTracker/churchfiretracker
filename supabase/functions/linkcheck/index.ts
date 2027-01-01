import { BROWSER_UA } from "../_shared/config.ts";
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

function classify(status: number | null, finalUrl: string, originalUrl: string, archiveUrl: string | null) {
  const ok = status != null && status >= 200 && status < 400;
  let redirected = false;
  try {
    redirected = new URL(finalUrl).href.replace(/\/$/, "") !== new URL(originalUrl).href.replace(/\/$/, "");
  } catch {
    redirected = false;
  }
  if (ok && redirected) return "redirected";
  if (ok) return "ok";
  if (archiveUrl) return "archived_only";
  return "broken";
}

Deno.serve(async (req) => {
  const env = edgeEnv();
  const client = { url: env.url, key: env.serviceRoleKey };
  if (!(await authorizeCron(req, client))) {
    return new Response("unauthorized", { status: 401 });
  }

  const claimed = await resumeOrStart(client, "linkcheck", req);
  if (isSkippedRun(claimed)) {
    return Response.json({ ok: true, status: "skipped" });
  }
  const run = claimed;
  const sources = await selectAll<{ id: string; url: string; archive_url: string | null }>(
    client,
    "sources",
    "?select=id,url,archive_url&order=id",
  );
  let index = Number(run.cursor?.index ?? 0);
  let written = run.items_written;
  const until = deadline();

  while (index < sources.length && timeLeft(until)) {
    const source = sources[index]!;
    let status: number | null = null;
    let finalUrl = source.url;
    try {
      let response = await politeFetch(source.url, {
        method: "HEAD",
        redirect: "follow",
        headers: { "User-Agent": BROWSER_UA },
      }, { minIntervalMs: 400, timeoutMs: 15000, retries: 1 });
      if (response.status >= 400) {
        response = await politeFetch(source.url, {
          method: "GET",
          redirect: "follow",
          headers: { "User-Agent": BROWSER_UA },
        }, { minIntervalMs: 400, timeoutMs: 20000, retries: 1 });
      }
      status = response.status;
      finalUrl = response.url || source.url;
    } catch {
      status = null;
    }
    await patchRows(client, "sources", `?id=eq.${encodeURIComponent(source.id)}`, {
      last_checked_at: new Date().toISOString(),
      last_http_status: status,
      link_status: classify(status, finalUrl, source.url, source.archive_url),
    });
    written += 1;
    index += 1;
  }

  const done = index >= sources.length;
  await saveCursor(client, run, { index }, sources.length, written, done, done
    ? `Checked ${written} source URLs. No rows deleted.`
    : `Link check paused at source ${index} of ${sources.length}.`);
  if (!done) await continueFunction("linkcheck", req.headers.get("x-cron-token") ?? "", client);
  return Response.json({ ok: true, done, index, written });
});
