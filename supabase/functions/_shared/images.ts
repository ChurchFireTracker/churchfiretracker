export type ChurchImageKind = "commons" | "article_preview";

export interface ChurchImageDraft {
  church_id: string;
  incident_id: string | null;
  kind: ChurchImageKind;
  image_url: string;
  source_page_url: string;
  credit: string;
  license: string | null;
  license_url: string | null;
  width: number | null;
  height: number | null;
}

const FREE_LICENSE = /^(cc0|pd|public domain|cc[- ]by(?:[- ]sa)?(?:[- ]\d(?:\.\d)?)?)$/i;

export function isFreeLicense(license: string | null | undefined): boolean {
  if (!license) return false;
  const normalized = license.replace(/[_/]/g, " ").replace(/\s+/g, " ").trim();
  if (/nc|nd|noncommercial|noderiv/i.test(normalized)) return false;
  return FREE_LICENSE.test(normalized) || /^cc by(?: sa)?(?: \d(?:\.\d)?)?$/i.test(normalized);
}

export function commonsThumbUrl(fileName: string, width = 800): string {
  const encoded = encodeURIComponent(fileName.replace(/^File:/i, "").replace(/ /g, "_"));
  return `https://commons.wikimedia.org/wiki/Special:FilePath/${encoded}?width=${width}`;
}

export function commonsFilePage(fileName: string): string {
  const encoded = encodeURIComponent(fileName.replace(/^File:/i, "").replace(/ /g, "_"));
  return `https://commons.wikimedia.org/wiki/File:${encoded}`;
}

export function fileNameFromWikidataImage(value: string): string | null {
  try {
    const url = new URL(value);
    const last = decodeURIComponent(url.pathname.split("/").filter(Boolean).pop() ?? "");
    return last ? last.replace(/^File:/i, "") : null;
  } catch {
    const trimmed = value.replace(/^File:/i, "").trim();
    return trimmed || null;
  }
}

const GENERIC_PREVIEW_TOKEN =
  /(?:^|[^a-z0-9])(?:open[-_]?graph|og[-_]?default|og[-_]?image|fbimage|site[-_]?image|favicon|placeholder|fallback|default|social|share|logo|tile|poster|brand|metatag)(?:[^a-z0-9]|$)/i;

const KNOWN_OUTLET_HOST =
  /(?:^|\.)(?:bbci\.co\.uk|bbc\.co\.uk|bbc\.com|rnz\.co\.nz|rnztools\.nz|nbcnews\.com|nbcnewyork\.com|nbc\.com|indcatholicnews\.com)$/i;

const OUTLET_ASSET_PATH = /\/(?:static|assets?|metadata|social|core\/website|img\/social)\//i;

const CHURCH_SUBJECT = /\b(?:church|cathedral|chapel|mission|basilica|parish|kirche|église|iglesia|igreja|chiesa)\b/i;

const OTHER_BUILDING =
  /\b(?:city[\s_-]?hall|town[\s_-]?hall|school|station|museum|library|courthouse|court[\s_-]?house|hospital|stadium|airport|parliament|capitol|university|college|hotel|police)\b/i;

const NAMED_ENTITIES: Record<string, string> = {
  amp: "&",
  quot: '"',
  apos: "'",
  lt: "<",
  gt: ">",
  nbsp: " ",
};

function decodeOnce(value: string): string {
  return value
    .replace(/&#x([0-9a-f]+);?/gi, (match, hex: string) => {
      const code = parseInt(hex, 16);
      return Number.isFinite(code) ? String.fromCodePoint(code) : match;
    })
    .replace(/&#(\d+);?/g, (match, code: string) => {
      const point = Number(code);
      return Number.isFinite(point) ? String.fromCodePoint(point) : match;
    })
    .replace(/&([a-z]+);/gi, (match, name: string) => NAMED_ENTITIES[name.toLowerCase()] ?? match);
}

export function decodeHtmlEntities(value: string): string {
  let current = value;
  for (let i = 0; i < 4; i++) {
    const next = decodeOnce(current);
    if (next === current) return current;
    current = next;
  }
  return current;
}

function previewPath(url: string): string {
  try {
    const parsed = new URL(url);
    return `${parsed.hostname}${decodeURIComponent(parsed.pathname)}`.toLowerCase();
  } catch {
    return url.toLowerCase();
  }
}

export function isGenericPreviewUrl(url: string): boolean {
  const decoded = decodeHtmlEntities(url);
  const path = previewPath(decoded);
  if (GENERIC_PREVIEW_TOKEN.test(path) || /\/theme\/images\//i.test(path)) return true;
  try {
    const parsed = new URL(decoded);
    if (KNOWN_OUTLET_HOST.test(parsed.hostname) && OUTLET_ASSET_PATH.test(parsed.pathname)) return true;
  } catch {
    return false;
  }
  return false;
}

function normalizedText(value: string): string {
  return value.normalize("NFKD").replace(/\p{M}/gu, "").toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, " ").trim();
}

function churchNameVariants(churchName: string): string[] {
  return [
    churchName,
    churchName.replace(/\([^)]*\)/g, " "),
    ...Array.from(churchName.matchAll(/\(([^)]*)\)/g), (match) => match[1] ?? ""),
  ].map(normalizedText).filter(Boolean);
}

function haystackHasChurchName(haystack: string, churchName: string): boolean {
  const label = ` ${normalizedText(haystack)} `;
  return churchNameVariants(churchName).some((name) => {
    if (!name) return false;
    if (name.split(" ").length === 1) return name.length >= 5 && label.includes(` ${name} `);
    return label.includes(` ${name} `);
  });
}

export function isChurchCommonsSubject(
  fileTitle: string,
  description: string | null | undefined,
  categories: string[] | null | undefined,
  churchName: string,
): boolean {
  const haystack = [fileTitle, description ?? "", ...(categories ?? [])].join(" ");
  const named = haystackHasChurchName(haystack, churchName);
  if (OTHER_BUILDING.test(haystack) && !named) return false;
  return named || CHURCH_SUBJECT.test(haystack);
}

export function isRepeatedPreviewUrl(
  imageUrl: string,
  sourcePageUrl: string,
  seen: Map<string, Set<string>>,
): boolean {
  const pages = seen.get(imageUrl) ?? new Set<string>();
  pages.add(sourcePageUrl);
  seen.set(imageUrl, pages);
  return pages.size >= 2;
}

export function isSiteDefaultPreview(
  imageUrl: string,
  rows: Array<{ image_url: string; source_page_url: string }>,
): boolean {
  const pages = new Set(
    rows.filter((row) => row.image_url === imageUrl).map((row) => row.source_page_url),
  );
  return pages.size >= 2;
}

export function extractPreviewImage(html: string, pageUrl: string): string | null {
  const patterns = [
    /<meta[^>]+property=["']og:image["'][^>]+content=["']([^"']+)["']/i,
    /<meta[^>]+content=["']([^"']+)["'][^>]+property=["']og:image["']/i,
    /<meta[^>]+name=["']twitter:image["'][^>]+content=["']([^"']+)["']/i,
    /<meta[^>]+content=["']([^"']+)["'][^>]+name=["']twitter:image["']/i,
  ];
  for (const pattern of patterns) {
    const match = html.match(pattern)?.[1]?.trim();
    if (!match) continue;
    try {
      const resolved = new URL(decodeHtmlEntities(match), pageUrl).toString();
      if (isGenericPreviewUrl(resolved)) continue;
      return resolved;
    } catch {
      continue;
    }
  }
  return null;
}

export function looksLikeImageResponse(status: number, contentType: string | null): boolean {
  return status === 200 && Boolean(contentType && contentType.toLowerCase().startsWith("image/"));
}

export function haversineMeters(
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number,
): number {
  const toRad = (value: number) => (value * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
  return 2 * 6371000 * Math.asin(Math.min(1, Math.sqrt(a)));
}
