import { BROWSER_UA } from "./config.ts";
import { politeFetch } from "./http.ts";
import { patchRows, selectAll, type SupabaseClient } from "./supabase.ts";

interface SourceRow {
  id: string;
  url: string;
  archive_url: string | null;
}

export type LinkStatus = "ok" | "broken" | "redirected" | "archived_only";

export function classifyLink(options: {
  status: number | null;
  finalUrl: string;
  originalUrl: string;
  archiveUrl: string | null;
}): LinkStatus {
  const ok = options.status != null && options.status >= 200 && options.status < 400;
  const redirected = (() => {
    try {
      return new URL(options.finalUrl).href.replace(/\/$/, "") !== new URL(options.originalUrl).href.replace(/\/$/, "");
    } catch {
      return false;
    }
  })();
  if (ok && redirected) return "redirected";
  if (ok) return "ok";
  if (options.archiveUrl) return "archived_only";
  return "broken";
}

async function probe(url: string): Promise<{ status: number | null; finalUrl: string }> {
  try {
    let response = await politeFetch(url, {
      method: "HEAD",
      redirect: "follow",
      headers: { "User-Agent": BROWSER_UA },
    }, { minIntervalMs: 400, timeoutMs: 20000, retries: 2 });
    if (response.status === 405 || response.status === 403 || response.status === 400) {
      response = await politeFetch(url, {
        method: "GET",
        redirect: "follow",
        headers: { "User-Agent": BROWSER_UA },
      }, { minIntervalMs: 400, timeoutMs: 25000, retries: 2 });
    } else if (response.status >= 400) {
      response = await politeFetch(url, {
        method: "GET",
        redirect: "follow",
        headers: { "User-Agent": BROWSER_UA },
      }, { minIntervalMs: 400, timeoutMs: 25000, retries: 2 });
    }
    return { status: response.status, finalUrl: response.url || url };
  } catch {
    return { status: null, finalUrl: url };
  }
}

export async function checkLinks(client: SupabaseClient): Promise<{ seen: number; written: number }> {
  const sources = await selectAll<SourceRow>(client, "sources", "?select=id,url,archive_url");
  let written = 0;
  for (const source of sources) {
    const probed = await probe(source.url);
    const linkStatus = classifyLink({
      status: probed.status,
      finalUrl: probed.finalUrl,
      originalUrl: source.url,
      archiveUrl: source.archive_url,
    });
    await patchRows(client, "sources", `?id=eq.${encodeURIComponent(source.id)}`, {
      last_checked_at: new Date().toISOString(),
      last_http_status: probed.status,
      link_status: linkStatus,
    });
    written += 1;
  }
  return { seen: sources.length, written };
}
