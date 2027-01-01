export interface SupabaseClient {
  url: string;
  key: string;
}

async function rest<T>(
  client: SupabaseClient,
  path: string,
  init: RequestInit = {},
): Promise<T> {
  const headers = new Headers(init.headers);
  headers.set("apikey", client.key);
  headers.set("Authorization", `Bearer ${client.key}`);
  if (!headers.has("Content-Type") && init.body) headers.set("Content-Type", "application/json");
  const response = await fetch(`${client.url.replace(/\/$/, "")}${path}`, { ...init, headers });
  if (!response.ok) {
    const body = await response.text();
    throw new Error(`Supabase ${response.status} ${path}: ${body.slice(0, 300)}`);
  }
  if (response.status === 204) return undefined as T;
  const text = await response.text();
  return (text ? JSON.parse(text) : undefined) as T;
}

const SELECT_PAGE_SIZE = 1000;

function queryHasLimit(query: string): boolean {
  return /(?:\?|&)limit=\d+/i.test(query);
}

export async function selectAll<T>(client: SupabaseClient, table: string, query = ""): Promise<T[]> {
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

export async function rpc<T>(client: SupabaseClient, name: string, body: unknown = {}): Promise<T> {
  return await rest<T>(client, `/rest/v1/rpc/${name}`, {
    method: "POST",
    body: JSON.stringify(body),
  });
}

export async function insertRow(client: SupabaseClient, table: string, row: unknown): Promise<void> {
  await rest(client, `/rest/v1/${table}`, {
    method: "POST",
    headers: { Prefer: "return=minimal" },
    body: JSON.stringify(row),
  });
}

export async function upsertRows(
  client: SupabaseClient,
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
  client: SupabaseClient,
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

export function ewktPoint(lon: number, lat: number): string {
  return `SRID=4326;POINT(${lon} ${lat})`;
}
