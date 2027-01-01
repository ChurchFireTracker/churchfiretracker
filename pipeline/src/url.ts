import { createHash } from "node:crypto";

const TRACKING_PARAMS = new Set([
  "utm_source",
  "utm_medium",
  "utm_campaign",
  "utm_term",
  "utm_content",
  "utm_id",
  "utm_name",
  "utm_cid",
  "utm_reader",
  "fbclid",
  "gclid",
  "gclsrc",
  "dclid",
  "msclkid",
  "mc_cid",
  "mc_eid",
  "igshid",
  "mkt_tok",
  "vero_id",
  "oly_anon_id",
  "oly_enc_id",
  "_hsenc",
  "_hsmi",
  "ncid",
  "cmpid",
  "oc",
  "ved",
  "usg",
  "sa",
  "source",
  "ref",
  "ref_src",
  "s",
  "ncid",
  "sr_share",
  "ncid",
]);

export function isGoogleNewsUrl(url: string): boolean {
  try {
    const host = new URL(url).hostname.replace(/^www\./, "");
    return host === "news.google.com";
  } catch {
    return false;
  }
}

export function normalizeUrl(raw: string): string {
  const trimmed = raw.trim();
  const parsed = new URL(trimmed);
  parsed.hash = "";
  parsed.hostname = parsed.hostname.toLowerCase();
  if (
    (parsed.protocol === "http:" && parsed.port === "80") ||
    (parsed.protocol === "https:" && parsed.port === "443")
  ) {
    parsed.port = "";
  }

  const kept = new URLSearchParams();
  for (const [key, value] of parsed.searchParams.entries()) {
    const lower = key.toLowerCase();
    if (TRACKING_PARAMS.has(lower) || lower.startsWith("utm_")) continue;
    kept.append(key, value);
  }
  const query = kept.toString();
  parsed.search = query ? `?${query}` : "";

  let pathname = parsed.pathname || "/";
  if (pathname.length > 1 && pathname.endsWith("/")) {
    pathname = pathname.slice(0, -1);
  }
  parsed.pathname = pathname;
  return parsed.toString();
}

export function urlHash(raw: string): string {
  return createHash("sha256").update(normalizeUrl(raw)).digest("hex");
}

export function stripPublisherSuffix(title: string): string {
  return title.replace(/\s+[-–|]\s+[^-–|]{2,40}$/u, "").trim();
}
