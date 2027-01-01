import { jaccard } from "./cluster.ts";
import { stripPublisherSuffix } from "./url.ts";

export const TITLE_SYNDICATION_JACCARD = 0.8;
export const TITLE_SYNDICATION_WINDOW_DAYS = 30;

export function normalizeTitle(title: string): string {
  return stripPublisherSuffix(title)
    .toLowerCase()
    .normalize("NFKD")
    .replace(/\p{M}/gu, "")
    .replace(/[^\p{L}\p{N}\s]/gu, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export function normalizedTitleTokens(title: string): string[] {
  const normalized = normalizeTitle(title);
  return normalized ? normalized.split(" ") : [];
}

export function isSyndicationDuplicate(title: string, knownNormalizedTitles: Iterable<string>): boolean {
  const normalized = normalizeTitle(title);
  if (!normalized) return false;
  const tokens = normalized.split(" ");
  for (const other of knownNormalizedTitles) {
    if (!other) continue;
    if (other === normalized) return true;
    if (jaccard(tokens, other.split(" ")) >= TITLE_SYNDICATION_JACCARD) return true;
  }
  return false;
}

export function syndicationWindowStart(now = Date.now()): string {
  return new Date(now - TITLE_SYNDICATION_WINDOW_DAYS * 24 * 60 * 60 * 1000).toISOString();
}

export function storedNormalizedTitle(
  title: string | null | undefined,
  refs: Record<string, unknown> | null | undefined,
): string {
  const stored = refs && typeof refs.normalized_title === "string" ? refs.normalized_title : "";
  if (stored.trim()) return stored;
  return title ? normalizeTitle(title) : "";
}

export function withNormalizedTitle(
  refs: Record<string, unknown> | null | undefined,
  title: string,
): Record<string, unknown> {
  return { ...(refs ?? {}), normalized_title: normalizeTitle(title) };
}
