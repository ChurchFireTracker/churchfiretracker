import { USER_AGENT } from "./config.ts";

export type FetchLike = typeof fetch;

export interface PoliteOptions {
  userAgent?: string;
  timeoutMs?: number;
  retries?: number;
  minIntervalMs?: number;
  deadlineMs?: number;
  fetchImpl?: FetchLike;
}

const lastCall = new Map<string, number>();
export const MAX_BACKOFF_MS = 10_000;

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

export function retryWaitMs(retryAfterHeader: string | null, attempt: number, fallbackBaseMs = 2000): number {
  const retryAfter = Number(retryAfterHeader);
  const raw = Number.isFinite(retryAfter) && retryAfter > 0
    ? retryAfter * 1000
    : fallbackBaseMs * 2 ** attempt;
  return Math.min(MAX_BACKOFF_MS, raw);
}

export function waitExceedsBudget(waitMs: number, deadlineMs?: number, now = Date.now()): boolean {
  return deadlineMs != null && now + waitMs >= deadlineMs;
}

export class BudgetExhaustedError extends Error {
  constructor(message = "Invocation budget exhausted before the next request") {
    super(message);
    this.name = "BudgetExhaustedError";
  }
}

export function isBudgetExhausted(error: unknown): error is BudgetExhaustedError {
  return error instanceof BudgetExhaustedError || (error instanceof Error && error.name === "BudgetExhaustedError");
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
    if (wait > 0) {
      if (waitExceedsBudget(wait, options.deadlineMs)) {
        throw new BudgetExhaustedError();
      }
      await sleep(wait);
    }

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
        const backoff = retryWaitMs(response.headers.get("retry-after"), attempt);
        if (waitExceedsBudget(backoff, options.deadlineMs)) throw new BudgetExhaustedError();
        await sleep(backoff);
        attempt += 1;
        continue;
      }
      return response;
    } catch (error) {
      lastCall.set(key, Date.now());
      if (attempt >= retries) throw error;
      const backoff = retryWaitMs(null, attempt, 1000);
      if (waitExceedsBudget(backoff, options.deadlineMs)) throw error;
      await sleep(backoff);
      attempt += 1;
    } finally {
      clearTimeout(timer);
    }
  }
}

export async function readText(response: Response): Promise<string> {
  return await response.text();
}
