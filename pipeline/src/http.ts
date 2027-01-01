import { USER_AGENT } from "./config.ts";

export type FetchLike = typeof fetch;

export interface PoliteOptions {
  userAgent?: string;
  timeoutMs?: number;
  retries?: number;
  minIntervalMs?: number;
  fetchImpl?: FetchLike;
}

const lastCall = new Map<string, number>();

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function hostKey(url: string): string {
  try {
    return new URL(url).host;
  } catch {
    return url;
  }
}

export async function politeFetch(
  url: string,
  init: RequestInit = {},
  options: PoliteOptions = {},
): Promise<Response> {
  const fetchImpl = options.fetchImpl ?? fetch;
  const retries = options.retries ?? 4;
  const timeoutMs = options.timeoutMs ?? 30000;
  const minIntervalMs = options.minIntervalMs ?? 0;
  const userAgent = options.userAgent ?? USER_AGENT;
  const key = hostKey(url);

  let attempt = 0;
  while (true) {
    const wait = (lastCall.get(key) ?? 0) + minIntervalMs - Date.now();
    if (wait > 0) await sleep(wait);

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
      const headers = new Headers(init.headers);
      if (!headers.has("User-Agent")) headers.set("User-Agent", userAgent);
      const response = await fetchImpl(url, {
        ...init,
        headers,
        signal: controller.signal,
      });
      lastCall.set(key, Date.now());

      if (response.status === 429 || response.status === 503) {
        if (attempt >= retries) return response;
        const retryAfter = Number(response.headers.get("retry-after"));
        const backoff = Number.isFinite(retryAfter) && retryAfter > 0
          ? retryAfter * 1000
          : Math.min(60000, 2000 * 2 ** attempt);
        await sleep(backoff);
        attempt += 1;
        continue;
      }
      return response;
    } catch (error) {
      lastCall.set(key, Date.now());
      if (attempt >= retries) throw error;
      await sleep(Math.min(30000, 1000 * 2 ** attempt));
      attempt += 1;
    } finally {
      clearTimeout(timer);
    }
  }
}

export async function readText(response: Response): Promise<string> {
  return await response.text();
}
