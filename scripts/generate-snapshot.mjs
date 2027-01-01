import { readFileSync, writeFileSync, mkdirSync, existsSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const seedDir = join(root, "data", "seed");
const outFile = join(root, "public", "data", "incidents.geojson");

function parseCsv(text) {
  const rows = [];
  let row = [];
  let field = "";
  let inQuotes = false;

  for (let i = 0; i < text.length; i += 1) {
    const char = text[i];
    const next = text[i + 1];
    if (inQuotes) {
      if (char === '"' && next === '"') {
        field += '"';
        i += 1;
      } else if (char === '"') {
        inQuotes = false;
      } else {
        field += char;
      }
      continue;
    }
    if (char === '"') {
      inQuotes = true;
    } else if (char === ",") {
      row.push(field);
      field = "";
    } else if (char === "\n") {
      row.push(field);
      rows.push(row);
      row = [];
      field = "";
    } else if (char !== "\r") {
      field += char;
    }
  }
  if (field.length > 0 || row.length > 0) {
    row.push(field);
    rows.push(row);
  }

  const [header, ...body] = rows.filter((item) => item.some((value) => value !== ""));
  return body.map((values) => {
    const record = {};
    header.forEach((key, index) => {
      record[key] = values[index] ?? "";
    });
    return record;
  });
}

function readSeedIds() {
  return parseCsv(readFileSync(join(seedDir, "incidents.csv"), "utf8")).map((row) => row.id);
}

function isCompleteSnapshot(collection, seedIds) {
  if (
    !collection ||
    collection.type !== "FeatureCollection" ||
    !Array.isArray(collection.features)
  ) {
    return false;
  }
  if (collection.features.length === 0) {
    return false;
  }

  const ids = [];
  for (const feature of collection.features) {
    const props = feature?.properties;
    if (!feature?.id || !props?.church_name || !props?.description) {
      return false;
    }
    if (!Array.isArray(props.sources) || props.sources.length === 0) {
      return false;
    }
    ids.push(feature.id);
  }

  const idSet = new Set(ids);
  const seedOnly = ids.length === seedIds.length && seedIds.every((id) => idSet.has(id));
  return !seedOnly;
}

function readExistingSnapshot() {
  if (!existsSync(outFile)) return null;
  try {
    return JSON.parse(readFileSync(outFile, "utf8"));
  } catch {
    return null;
  }
}

async function snapshotFromSupabase() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if (!url || !key) {
    throw new Error("Supabase credentials are missing");
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 15000);
  try {
    const response = await fetch(`${url.replace(/\/$/, "")}/rest/v1/rpc/public_incidents_geojson`, {
      method: "POST",
      headers: {
        apikey: key,
        Authorization: `Bearer ${key}`,
        "Content-Type": "application/json",
      },
      body: "{}",
      signal: controller.signal,
    });

    if (!response.ok) {
      throw new Error(`Supabase snapshot request failed: ${response.status}`);
    }

    const data = await response.json();
    if (!data || data.type !== "FeatureCollection" || !Array.isArray(data.features)) {
      throw new Error("Supabase snapshot was not a GeoJSON FeatureCollection");
    }
    return data;
  } finally {
    clearTimeout(timer);
  }
}

function writeSnapshot(collection, origin) {
  const payload = {
    ...collection,
    generated_at: new Date().toISOString(),
  };
  mkdirSync(dirname(outFile), { recursive: true });
  writeFileSync(outFile, `${JSON.stringify(payload)}\n`);
  console.log(
    `Wrote ${collection.features.length} published incidents to public/data/incidents.geojson from ${origin}`,
  );
}

async function main() {
  const seedIds = readSeedIds();
  const existing = readExistingSnapshot();

  try {
    const live = await snapshotFromSupabase();
    if (!Array.isArray(live.features) || live.features.length === 0) {
      throw new Error("Live snapshot was empty");
    }
    writeSnapshot(live, "supabase");
    return;
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    if (isCompleteSnapshot(existing, seedIds)) {
      console.warn(
        `Live snapshot unavailable (${message}); keeping the committed complete snapshot.`,
      );
      return;
    }
    console.error(
      `Live snapshot unavailable (${message}) and no complete committed snapshot is present. Refusing to publish the seed dataset.`,
    );
    process.exit(1);
  }
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
