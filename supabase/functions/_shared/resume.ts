import { sha256Hex } from "./sha256.ts";
import { normalizeUrl, urlHash } from "./url.ts";

export function feedItemHash(url: string): string {
  try {
    return urlHash(normalizeUrl(url));
  } catch {
    return sha256Hex(url.trim());
  }
}

export function resumeHitIndex(
  itemHashes: string[],
  lastItemHash: string | null | undefined,
  fallbackIndex: number,
): number {
  if (lastItemHash) {
    const found = itemHashes.indexOf(lastItemHash);
    if (found >= 0) return found + 1;
  }
  if (!Number.isFinite(fallbackIndex) || fallbackIndex < 0) return 0;
  return Math.min(Math.floor(fallbackIndex), itemHashes.length);
}
