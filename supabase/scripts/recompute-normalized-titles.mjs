#!/usr/bin/env node
/**
 * Recompute candidates.refs.normalized_title after the NFKD mark-stripping change.
 * Not applied automatically. Run only after reviewing the title-dedupe change:
 *
 *   SUPABASE_URL=... SUPABASE_SERVICE_ROLE_KEY=... node supabase/scripts/recompute-normalized-titles.mjs
 *
 * The script pages through candidates, writes the new normalized title into refs,
 * and leaves every other refs key unchanged.
 */

const PAGE = 500;

function stripPublisherSuffix(title) {
  return title.replace(/\s+[-–|]\s+[^-–|]{2,40}$/u, "").trim();
}

export function normalizeTitle(title) {
  return stripPublisherSuffix(title)
    .toLowerCase()
    .normalize("NFKD")
    .replace(/\p{M}/gu, "")
    .replace(/[^\p{L}\p{N}\s]/gu, " ")
    .replace(/\s+/g, " ")
    .trim();
}

async function rest(url, key, path, init = {}) {
  const headers = new Headers(init.headers);
  headers.set("apikey", key);
  headers.set("Authorization", `Bearer ${key}`);
  if (init.body && !headers.has("Content-Type")) headers.set("Content-Type", "application/json");
  const response = await fetch(`${url.replace(/\/$/, "")}${path}`, { ...init, headers });
  if (!response.ok) {
    throw new Error(`Supabase ${response.status} ${path}: ${(await response.text()).slice(0, 300)}`);
  }
  if (response.status === 204) return undefined;
  const text = await response.text();
  return text ? JSON.parse(text) : undefined;
}

async function main() {
  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) {
    throw new Error("Set SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY before running this script.");
  }

  let offset = 0;
  let updated = 0;
  let scanned = 0;

  while (true) {
    const rows = await rest(
      url,
      key,
      `/rest/v1/candidates?select=id,title,refs&order=id&limit=${PAGE}&offset=${offset}`,
    );
    if (!Array.isArray(rows) || rows.length === 0) break;

    for (const row of rows) {
      scanned += 1;
      const title = typeof row.title === "string" ? row.title : "";
      const next = normalizeTitle(title);
      const refs = row.refs && typeof row.refs === "object" ? { ...row.refs } : {};
      if (refs.normalized_title === next) continue;
      refs.normalized_title = next;
      await rest(url, key, `/rest/v1/candidates?id=eq.${row.id}`, {
        method: "PATCH",
        headers: { Prefer: "return=minimal" },
        body: JSON.stringify({ refs }),
      });
      updated += 1;
    }

    if (rows.length < PAGE) break;
    offset += PAGE;
  }

  console.log(`Recomputed normalized titles for ${updated} of ${scanned} candidates.`);
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
