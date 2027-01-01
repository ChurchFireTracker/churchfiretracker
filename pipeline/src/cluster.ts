import { createHash } from "node:crypto";
import { TITLE_CLUSTER_MIN, TITLE_DUPLICATE_MIN } from "./config.ts";
import { stripPublisherSuffix } from "./url.ts";

const STOP = new Set([
  "the", "a", "an", "of", "and", "in", "on", "at", "to", "for", "after", "from",
  "le", "la", "les", "de", "des", "un", "une", "el", "los", "las", "der", "die",
  "das", "und", "il", "lo", "gli",
]);

export interface ClusterItem {
  title: string;
  publishedAt?: string | null;
  placeText?: string | null;
}

export function titleTokens(title: string): string[] {
  return stripPublisherSuffix(title)
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[^\p{L}\p{N}\s]/gu, " ")
    .split(/\s+/)
    .filter((token) => token.length > 1 && !STOP.has(token));
}

export function jaccard(a: string[], b: string[]): number {
  const left = new Set(a);
  const right = new Set(b);
  if (left.size === 0 && right.size === 0) return 1;
  let inter = 0;
  for (const token of left) if (right.has(token)) inter += 1;
  const union = left.size + right.size - inter;
  return union === 0 ? 0 : inter / union;
}

function dayKey(value?: string | null): string {
  if (!value) return "unknown-date";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value.slice(0, 10);
  return date.toISOString().slice(0, 10);
}

function placeKey(value?: string | null): string {
  return (value ?? "").trim().toLowerCase() || "unknown-place";
}

export function clusterKey(item: ClusterItem): string {
  const tokens = titleTokens(item.title).slice().sort().slice(0, 8).join(" ");
  const raw = `${tokens}|${dayKey(item.publishedAt)}|${placeKey(item.placeText)}`;
  return createHash("sha256").update(raw).digest("hex").slice(0, 16);
}

export function sameCluster(a: ClusterItem, b: ClusterItem): boolean {
  const sim = jaccard(titleTokens(a.title), titleTokens(b.title));
  if (sim < TITLE_CLUSTER_MIN) return false;
  const dayA = dayKey(a.publishedAt);
  const dayB = dayKey(b.publishedAt);
  if (dayA !== "unknown-date" && dayB !== "unknown-date" && dayA !== dayB) return false;
  const placeA = placeKey(a.placeText);
  const placeB = placeKey(b.placeText);
  if (placeA !== "unknown-place" && placeB !== "unknown-place" && placeA !== placeB) return false;
  return true;
}

export function isNearDuplicate(a: ClusterItem, b: ClusterItem): boolean {
  return sameCluster(a, b) && jaccard(titleTokens(a.title), titleTokens(b.title)) >= TITLE_DUPLICATE_MIN;
}

export function assignClusters<T extends ClusterItem>(items: T[]): Array<T & { clusterKey: string; duplicate: boolean }> {
  const assigned: Array<T & { clusterKey: string; duplicate: boolean }> = [];
  for (const item of items) {
    const match = assigned.find((other) => sameCluster(item, other));
    if (match) {
      assigned.push({
        ...item,
        clusterKey: match.clusterKey,
        duplicate: isNearDuplicate(item, match),
      });
    } else {
      assigned.push({ ...item, clusterKey: clusterKey(item), duplicate: false });
    }
  }
  return assigned;
}
