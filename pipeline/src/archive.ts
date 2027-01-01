import { USER_AGENT } from "./config.ts";
import { politeFetch } from "./http.ts";
import { patchRows, selectAll, type SupabaseClient } from "./supabase.ts";

interface SourceRow {
  id: string;
  url: string;
  archive_url: string | null;
}

interface Availability {
  archived_snapshots?: {
    closest?: { available?: boolean; url?: string };
  };
}

export async function lookupArchive(url: string): Promise<string | null> {
  const response = await politeFetch(
    `https://archive.org/wayback/available?url=${encodeURIComponent(url)}`,
    { headers: { "User-Agent": USER_AGENT } },
    { minIntervalMs: 1000, timeoutMs: 20000 },
  );
  if (!response.ok) return null;
  const body = (await response.json()) as Availability;
  const closest = body.archived_snapshots?.closest;
  if (closest?.available && closest.url) return closest.url.replace(/^http:/, "https:");
  return null;
}

export async function requestSave(url: string): Promise<void> {
  await politeFetch(
    `https://web.archive.org/save/${url}`,
    { headers: { "User-Agent": USER_AGENT }, redirect: "follow" },
    { minIntervalMs: 15000, timeoutMs: 60000, retries: 5 },
  );
}

export async function archiveSources(client: SupabaseClient): Promise<{ seen: number; written: number }> {
  const sources = await selectAll<SourceRow>(
    client,
    "sources",
    "?archive_url=is.null&select=id,url,archive_url",
  );
  let written = 0;
  for (const source of sources) {
    let archiveUrl = await lookupArchive(source.url);
    if (!archiveUrl) {
      await requestSave(source.url);
      archiveUrl = await lookupArchive(source.url);
    }
    if (!archiveUrl) continue;
    await patchRows(client, "sources", `?id=eq.${encodeURIComponent(source.id)}&archive_url=is.null`, {
      archive_url: archiveUrl,
    });
    written += 1;
  }
  return { seen: sources.length, written };
}
