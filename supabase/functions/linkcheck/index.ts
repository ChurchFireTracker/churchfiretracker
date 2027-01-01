import { BROWSER_UA } from "../_shared/config.ts";
import { isBudgetExhausted, politeFetch } from "../_shared/http.ts";
import { looksLikeImageResponse } from "../_shared/images.ts";
import {
  authorizeCron,
  continueFunction,
  deadline,
  edgeEnv,
  patchRows,
  isSkippedRun,
  renewLease,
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
  let imageIndex = Number(run.cursor?.imageIndex ?? 0);
  let written = run.items_written;
  const until = deadline();
  const images = await selectAll<{ id: string; image_url: string }>(
    client,
    "church_images",
    "?status=eq.active&select=id,image_url&order=id",
  );

  while (index < sources.length && timeLeft(until)) {
    const source = sources[index]!;
    let status: number | null = null;
    let finalUrl = source.url;
    try {
      await renewLease(client, run);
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
    } catch (error) {
      if (isBudgetExhausted(error)) break;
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

  while (index >= sources.length && imageIndex < images.length && timeLeft(until)) {
    const image = images[imageIndex]!;
    try {
      await renewLease(client, run);
      const response = await politeFetch(image.image_url, {
        method: "GET",
        redirect: "follow",
        headers: { "User-Agent": BROWSER_UA, Accept: "image/*" },
      }, { minIntervalMs: 400, timeoutMs: 15000, retries: 1, deadlineMs: until });
      const ok = looksLikeImageResponse(response.status, response.headers.get("content-type"));
      await patchRows(client, "church_images", `?id=eq.${image.id}`, {
        checked_at: new Date().toISOString(),
        status: ok ? "active" : "broken",
      });
    } catch (error) {
      if (isBudgetExhausted(error)) break;
      await patchRows(client, "church_images", `?id=eq.${image.id}`, {
        checked_at: new Date().toISOString(),
        status: "broken",
      });
    }
    written += 1;
    imageIndex += 1;
  }

  const done = index >= sources.length && imageIndex >= images.length;
  await saveCursor(client, run, { index, imageIndex }, sources.length + images.length, written, done, done
    ? `Checked ${sources.length} source URLs and ${images.length} church images. No rows deleted.`
    : `Link check paused at source ${index} of ${sources.length}, image ${imageIndex} of ${images.length}.`);
  if (!done) await continueFunction("linkcheck", req.headers.get("x-cron-token") ?? "", client);
  return Response.json({ ok: true, done, index, imageIndex, written });
});
