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

const GENERIC_PREVIEW = /logo|fallback|default|placeholder|metatag|og-image|\/theme\/images\//i;

export function decodeHtmlEntities(value: string): string {
  return value
    .replace(/&nbsp;/gi, " ")
    .replace(/&quot;/gi, '"')
    .replace(/&#0*38;|&amp;/gi, "&")
    .replace(/&#0*39;|&apos;/gi, "'")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&#x([0-9a-f]+);/gi, (_, hex: string) => String.fromCodePoint(parseInt(hex, 16)))
    .replace(/&#(\d+);/g, (_, code: string) => String.fromCodePoint(Number(code)));
}

export function isGenericPreviewUrl(url: string): boolean {
  return GENERIC_PREVIEW.test(url);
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
