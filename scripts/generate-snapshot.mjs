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

function emptyToNull(value) {
  return value === "" || value == null ? null : value;
}

function readSeed(name) {
  return parseCsv(readFileSync(join(seedDir, name), "utf8"));
}

function snapshotFromSeed() {
  const churches = new Map(readSeed("churches.csv").map((row) => [row.id, row]));
  const sources = new Map(readSeed("sources.csv").map((row) => [row.id, row]));
  const links = readSeed("incident_sources.csv");
  const incidents = readSeed("incidents.csv");

  const features = incidents
    .map((incident) => {
      const church = churches.get(incident.church_id);
      if (!church) {
        throw new Error(`Missing church ${incident.church_id} for ${incident.id}`);
      }
      const incidentSources = links
        .filter((link) => link.incident_id === incident.id)
        .map((link) => {
          const source = sources.get(link.source_id);
          if (!source) {
            throw new Error(`Missing source ${link.source_id} for ${incident.id}`);
          }
          return {
            id: source.id,
            url: source.url,
            archive_url: emptyToNull(source.archive_url),
            publisher: source.publisher,
            title: source.title,
            published_at: emptyToNull(source.published_at),
            source_type: source.source_type,
            language: emptyToNull(source.language),
            supports: link.supports.split(";").filter(Boolean),
          };
        })
        .sort((a, b) => a.id.localeCompare(b.id));

      if (!incident.incident_type) {
        throw new Error(`${incident.id} is missing incident_type`);
      }
      if (
        incident.cause === "accidental" &&
        incident.incident_type !== "fire" &&
        incident.incident_type !== "explosion"
      ) {
        throw new Error(`${incident.id} cannot be accidental for type ${incident.incident_type}`);
      }

      const supports = new Set(incidentSources.flatMap((source) => source.supports));
      for (const field of ["description", "cause", "severity"]) {
        if (!supports.has(field)) {
          throw new Error(`${incident.id} cannot be published: sources do not support ${field}`);
        }
      }

      return {
        type: "Feature",
        id: incident.id,
        geometry: {
          type: "Point",
          coordinates: [Number(church.lon), Number(church.lat)],
        },
        properties: {
          id: incident.id,
          church_id: church.id,
          church_name: church.name,
          denomination: emptyToNull(church.denomination),
          country_iso2: church.country_iso2,
          region: emptyToNull(church.region),
          city: emptyToNull(church.city),
          location_precision: church.location_precision,
          incident_date: incident.incident_date,
          date_precision: incident.date_precision,
          incident_type: incident.incident_type,
          description: incident.description,
          cause: incident.cause,
          severity: incident.severity,
          outcome: incident.outcome,
          outcome_as_of: emptyToNull(incident.outcome_as_of),
          data_notes: emptyToNull(incident.data_notes),
          last_verified_at: null,
          year_built: church.year_built === "" ? null : Number(church.year_built),
          year_built_note: null,
          history_note: null,
          history_source_id: null,
          image: null,
          sources: incidentSources,
        },
      };
    })
    .sort((a, b) => {
      const byDate = a.properties.incident_date.localeCompare(b.properties.incident_date);
      return byDate !== 0 ? byDate : a.id.localeCompare(b.id);
    });

  return { type: "FeatureCollection", features };
}

async function snapshotFromSupabase() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if (!url || !key) {
    return null;
  }

  const response = await fetch(`${url.replace(/\/$/, "")}/rest/v1/rpc/public_incidents_geojson`, {
    method: "POST",
    headers: {
      apikey: key,
      Authorization: `Bearer ${key}`,
      "Content-Type": "application/json",
    },
    body: "{}",
  });

  if (!response.ok) {
    throw new Error(`Supabase snapshot request failed: ${response.status}`);
  }

  const data = await response.json();
  if (!data || data.type !== "FeatureCollection" || !Array.isArray(data.features)) {
    throw new Error("Supabase snapshot was not a GeoJSON FeatureCollection");
  }
  return data;
}

async function main() {
  mkdirSync(dirname(outFile), { recursive: true });
  let collection = null;
  let origin = "seed";

  try {
    collection = await snapshotFromSupabase();
    if (collection) {
      origin = "supabase";
    }
  } catch (error) {
    console.warn(`Live snapshot unavailable, using seed CSVs: ${error.message}`);
  }

  if (!collection) {
    collection = snapshotFromSeed();
  }

  writeFileSync(outFile, `${JSON.stringify(collection)}\n`);
  const existing = existsSync(outFile);
  console.log(
    `Wrote ${collection.features.length} published incidents to public/data/incidents.geojson from ${origin}${existing ? "" : ""}`,
  );
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
