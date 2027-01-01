import { mkdirSync, readFileSync, writeFileSync, existsSync } from "node:fs";
import { dirname, join } from "node:path";
import { publicSupabaseConfig } from "./config.ts";
import { rpc, selectAll, type SupabaseClient } from "./supabase.ts";

interface Geojson {
  type: string;
  features: Array<{
    type: string;
    id?: string;
    geometry: unknown;
    properties: Record<string, unknown> & {
      sources?: Array<Record<string, unknown>>;
    };
  }>;
}

function csvEscape(value: unknown): string {
  if (value == null) return "";
  const text = Array.isArray(value) ? value.join("|") : String(value);
  if (/[",\n]/.test(text)) return `"${text.replace(/"/g, '""')}"`;
  return text;
}

function toCsv(rows: Array<Record<string, unknown>>, columns: string[]): string {
  const lines = [columns.join(",")];
  for (const row of rows) {
    lines.push(columns.map((column) => csvEscape(row[column])).join(","));
  }
  return `${lines.join("\n")}\n`;
}

function writeIfChanged(path: string, content: string): boolean {
  mkdirSync(dirname(path), { recursive: true });
  if (existsSync(path) && readFileSync(path, "utf8") === content) return false;
  writeFileSync(path, content);
  return true;
}

export async function exportPublished(rootDir: string): Promise<{ changed: boolean; incidents: number; sources: number }> {
  const cfg = publicSupabaseConfig();
  const client: SupabaseClient = { url: cfg.supabaseUrl, key: cfg.publishableKey };
  const geojson = await rpc<Geojson>(client, "public_incidents_geojson");
  const sources = await selectAll<Record<string, unknown>>(
    client,
    "sources",
    "?select=id,url,archive_url,publisher,title,published_at,source_type,language&order=id",
  );
  await selectAll(client, "public_churches", "?select=id&limit=1");
  await selectAll(client, "incidents", "?select=id&status=eq.published&limit=1");

  const incidentRows = (geojson.features ?? []).map((feature) => {
    const props = { ...feature.properties };
    delete props.sources;
    const coords = (feature.geometry as { coordinates?: [number, number] } | null)?.coordinates;
    return {
      ...props,
      lon: coords?.[0] ?? "",
      lat: coords?.[1] ?? "",
    };
  });

  const incidentColumns = [
    "id", "church_id", "church_name", "denomination", "country_iso2", "region", "city",
    "location_precision", "incident_date", "date_precision", "incident_type", "description",
    "cause", "severity", "outcome", "outcome_as_of", "lat", "lon",
  ];
  const sourceColumns = ["id", "url", "archive_url", "publisher", "title", "published_at", "source_type", "language"];

  const dataDir = join(rootDir, "data");
  const generatedAt = new Date().toISOString();
  const csv = toCsv(incidentRows, incidentColumns);
  const geo = `${JSON.stringify({
    type: "FeatureCollection",
    generated_at: generatedAt,
    license: "CC BY 4.0",
    features: geojson.features ?? [],
  }, null, 2)}\n`;
  const sourcesCsv = toCsv(sources, sourceColumns);
  const datapackage = `${JSON.stringify({
    name: "churchfiretracker",
    title: "ChurchFireTracker published incidents",
    licenses: [
      {
        name: "CC-BY-4.0",
        title: "Creative Commons Attribution 4.0 International",
        path: "https://creativecommons.org/licenses/by/4.0/",
      },
    ],
    generated_at: generatedAt,
    resources: [
      { name: "churchfiretracker", path: "churchfiretracker.csv", mediatype: "text/csv" },
      { name: "churchfiretracker-geojson", path: "churchfiretracker.geojson", mediatype: "application/geo+json" },
      { name: "sources", path: "sources.csv", mediatype: "text/csv" },
    ],
  }, null, 2)}\n`;

  // Compare content without generated_at so unchanged published data does not churn commits.
  const csvChanged = writeIfChanged(join(dataDir, "churchfiretracker.csv"), csv);
  const sourcesChanged = writeIfChanged(join(dataDir, "sources.csv"), sourcesCsv);
  const geoPath = join(dataDir, "churchfiretracker.geojson");
  const pkgPath = join(dataDir, "datapackage.json");
  const previousGeo = existsSync(geoPath) ? stripGenerated(readFileSync(geoPath, "utf8")) : "";
  const previousPkg = existsSync(pkgPath) ? stripGenerated(readFileSync(pkgPath, "utf8")) : "";
  const geoChanged = previousGeo !== stripGenerated(geo);
  const pkgChanged = previousPkg !== stripGenerated(datapackage);
  if (geoChanged) writeFileSync(geoPath, geo);
  if (pkgChanged || csvChanged || sourcesChanged || geoChanged) writeFileSync(pkgPath, datapackage);

  return {
    changed: csvChanged || sourcesChanged || geoChanged || pkgChanged,
    incidents: incidentRows.length,
    sources: sources.length,
  };
}

function stripGenerated(text: string): string {
  return text.replace(/"generated_at":\s*"[^"]+"/g, '"generated_at": ""');
}
