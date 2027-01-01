import { EDGE_TIME_BUDGET_MS, USER_AGENT } from "./config.ts";
import { politeFetch } from "./http.ts";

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

export async function selectAll<T>(client: DbClient, table: string, query = ""): Promise<T[]> {
  return await rest<T[]>(client, `/rest/v1/${table}${query}`);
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
}

export async function resumeOrStart(
  client: DbClient,
  job: string,
): Promise<RunRow> {
  const open = await selectAll<RunRow>(
    client,
    "pipeline_runs",
    `?job=eq.${job}&status=eq.running&select=id,job,status,cursor,items_seen,items_written&order=started_at.desc&limit=1`,
  );
  if (open[0]) return open[0];
  const id = crypto.randomUUID();
  await insertRow(client, "pipeline_runs", {
    id,
    job,
    status: "running",
    cursor: {},
    items_seen: 0,
    items_written: 0,
  });
  return { id, job, status: "running", cursor: {}, items_seen: 0, items_written: 0 };
}

export async function saveCursor(
  client: DbClient,
  run: RunRow,
  cursor: Record<string, unknown>,
  seen: number,
  written: number,
  done: boolean,
  message: string,
): Promise<void> {
  await patchRows(client, "pipeline_runs", `?id=eq.${run.id}`, {
    cursor,
    items_seen: seen,
    items_written: written,
    message,
    status: done ? "success" : "running",
    finished_at: done ? new Date().toISOString() : null,
  });
}
