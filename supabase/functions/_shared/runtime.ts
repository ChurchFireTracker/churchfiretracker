import { EDGE_TIME_BUDGET_MS, PIPELINE_LEASE_TTL_SECONDS, USER_AGENT } from "./config.ts";

export interface DbClient {
  url: string;
  key: string;
}

export function edgeEnv(): { url: string; serviceRoleKey: string } {
  const url = Deno.env.get("SUPABASE_URL");
  const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!url || !serviceRoleKey) {
    throw new Error("Edge Function is missing SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY");
  }
  return { url, serviceRoleKey };
}

export function deadline(): number {
  return Date.now() + EDGE_TIME_BUDGET_MS;
}

export function timeLeft(until: number): boolean {
  return Date.now() < until;
}

async function rest<T>(client: DbClient, path: string, init: RequestInit = {}): Promise<T> {
  const headers = new Headers(init.headers);
  headers.set("apikey", client.key);
  headers.set("Authorization", `Bearer ${client.key}`);
  if (init.body && !headers.has("Content-Type")) headers.set("Content-Type", "application/json");
  const response = await fetch(`${client.url.replace(/\/$/, "")}${path}`, { ...init, headers });
  if (!response.ok) {
    throw new Error(`Supabase ${response.status} ${path}: ${(await response.text()).slice(0, 300)}`);
  }
  if (response.status === 204) return undefined as T;
  const text = await response.text();
  return (text ? JSON.parse(text) : undefined) as T;
}

const SELECT_PAGE_SIZE = 1000;

function queryHasLimit(query: string): boolean {
  return /(?:\?|&)limit=\d+/i.test(query);
}

export async function selectAll<T>(client: DbClient, table: string, query = ""): Promise<T[]> {
  if (queryHasLimit(query)) {
    return await rest<T[]>(client, `/rest/v1/${table}${query}`);
  }

  const rows: T[] = [];
  let from = 0;
  while (true) {
    const page = await rest<T[]>(client, `/rest/v1/${table}${query}`, {
      headers: {
        Range: `${from}-${from + SELECT_PAGE_SIZE - 1}`,
        "Range-Unit": "items",
      },
    });
    rows.push(...page);
    if (page.length < SELECT_PAGE_SIZE) break;
    from += SELECT_PAGE_SIZE;
  }
  return rows;
}

export async function rpc<T>(client: DbClient, name: string, body: unknown): Promise<T> {
  return await rest<T>(client, `/rest/v1/rpc/${name}`, {
    method: "POST",
    body: JSON.stringify(body),
  });
}

export async function insertRow(client: DbClient, table: string, row: unknown): Promise<void> {
  await rest(client, `/rest/v1/${table}`, {
    method: "POST",
    headers: { Prefer: "return=minimal" },
    body: JSON.stringify(row),
  });
}

export async function upsertRows(
  client: DbClient,
  table: string,
  rows: unknown[],
  onConflict: string,
): Promise<void> {
  if (rows.length === 0) return;
  await rest(client, `/rest/v1/${table}?on_conflict=${encodeURIComponent(onConflict)}`, {
    method: "POST",
    headers: { Prefer: "resolution=merge-duplicates,return=minimal" },
    body: JSON.stringify(rows),
  });
}

export async function patchRows(
  client: DbClient,
  table: string,
  query: string,
  patch: unknown,
): Promise<void> {
  await rest(client, `/rest/v1/${table}${query}`, {
    method: "PATCH",
    headers: { Prefer: "return=minimal" },
    body: JSON.stringify(patch),
  });
}

export async function authorizeCron(req: Request, client: DbClient): Promise<boolean> {
  const token = req.headers.get("x-cron-token") ?? "";
  if (!token) return false;
  return await rpc<boolean>(client, "pipeline_cron_token_ok", { token });
}

export function isContinuation(req: Request): boolean {
  return req.headers.get("x-pipeline-continuation") === "1";
}

export async function continueFunction(
  functionName: string,
  token: string,
  client: DbClient,
): Promise<void> {
  // Hand the rest of the run to a fresh invocation without waiting for it to
  // finish. Waiting (and retrying after the 5 s abort) made every caller time
  // out while its child kept running and spawned children of its own, which
  // multiplied invocations until the platform rate-limited them and the chain
  // died. Each invocation now starts at most one successor, and the request is
  // kept alive in the background until the successor responds.
  const request = fetch(`${client.url.replace(/\/$/, "")}/functions/v1/${functionName}`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-cron-token": token,
      "x-pipeline-continuation": "1",
      "User-Agent": USER_AGENT,
    },
    body: "{}",
  }).then((response) => {
    if (!response.ok) console.error(`continuation of ${functionName} returned ${response.status}`);
  }).catch((error) => {
    console.error(`continuation of ${functionName} failed: ${String(error)}`);
  });
  const runtime = (globalThis as { EdgeRuntime?: { waitUntil?: (p: Promise<unknown>) => void } }).EdgeRuntime;
  if (runtime?.waitUntil) runtime.waitUntil(request);
  else await request;
}

export interface RunRow {
  id: string;
  job: string;
  status: string;
  cursor: Record<string, unknown> | null;
  items_seen: number;
  items_written: number;
  details?: Record<string, unknown> | null;
  lease_owner?: string | null;
}

export interface SkippedRun {
  status: "skipped";
}

export function isSkippedRun(run: RunRow | SkippedRun): run is SkippedRun {
  return run.status === "skipped" && !("id" in run);
}

export async function resumeOrStart(
  client: DbClient,
  job: string,
  req: Request,
): Promise<RunRow | SkippedRun> {
  const owner = crypto.randomUUID();
  const claimed = await rpc<RunRow | RunRow[] | null>(client, "claim_pipeline_run", {
    p_job: job,
    p_owner: owner,
    p_ttl_seconds: PIPELINE_LEASE_TTL_SECONDS,
    p_takeover: isContinuation(req),
  });
  const row = Array.isArray(claimed) ? claimed[0] : claimed;
  if (!row || !row.id) return { status: "skipped" };
  return { ...row, lease_owner: owner };
}

export async function saveCursor(
  client: DbClient,
  run: RunRow,
  cursor: Record<string, unknown>,
  seen: number,
  written: number,
  done: boolean,
  message: string,
  details?: Record<string, unknown>,
): Promise<void> {
  const patch: Record<string, unknown> = {
    cursor,
    items_seen: seen,
    items_written: written,
    message,
    status: done ? "success" : "running",
    finished_at: done ? new Date().toISOString() : null,
    lease_expires_at: done
      ? new Date().toISOString()
      : new Date(Date.now() + PIPELINE_LEASE_TTL_SECONDS * 1000).toISOString(),
  };
  if (details) patch.details = details;
  if (done) patch.lease_owner = null;
  if (!run.lease_owner) {
    throw new Error("Cannot save a pipeline cursor without a lease owner");
  }
  const updated = await rest<Array<{ id: string }>>(
    client,
    `/rest/v1/pipeline_runs?id=eq.${run.id}&status=eq.running&lease_owner=eq.${run.lease_owner}`,
    {
      method: "PATCH",
      headers: { Prefer: "return=representation" },
      body: JSON.stringify(patch),
    },
  );
  if (!updated?.[0]) {
    throw new Error("Pipeline run lease was lost before the cursor could be saved");
  }
}

export async function renewLease(client: DbClient, run: RunRow): Promise<void> {
  if (!run.lease_owner) {
    throw new Error("Cannot renew a pipeline lease without an owner");
  }
  const updated = await rest<Array<{ id: string }>>(
    client,
    `/rest/v1/pipeline_runs?id=eq.${run.id}&status=eq.running&lease_owner=eq.${run.lease_owner}`,
    {
      method: "PATCH",
      headers: { Prefer: "return=representation" },
      body: JSON.stringify({
        lease_expires_at: new Date(Date.now() + PIPELINE_LEASE_TTL_SECONDS * 1000).toISOString(),
      }),
    },
  );
  if (!updated?.[0]) {
    throw new Error("Pipeline run lease was lost before it could be renewed");
  }
}
