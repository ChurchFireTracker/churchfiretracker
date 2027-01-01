import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const collection = JSON.parse(
  readFileSync(join(root, "public", "data", "incidents.geojson"), "utf8"),
);
const license = "CC BY 4.0";
const apiDir = join(root, "public", "api", "v1");
const incidentDir = join(apiDir, "incidents");
const feedDir = join(root, "public", "feed");

mkdirSync(incidentDir, { recursive: true });
mkdirSync(feedDir, { recursive: true });

function writeJson(path, value) {
  writeFileSync(path, `${JSON.stringify(value, null, 2)}\n`);
}

const incidents = collection.features.map((feature) => ({
  id: feature.properties.id,
  ...feature.properties,
  longitude: feature.geometry.coordinates[0],
  latitude: feature.geometry.coordinates[1],
}));

writeJson(join(apiDir, "incidents.json"), {
  license,
  attribution: "ChurchFireTracker, https://churchfiretracker.com",
  incidents,
});
writeJson(join(apiDir, "incidents.geojson"), {
  ...collection,
  license,
  attribution: "ChurchFireTracker, https://churchfiretracker.com",
});

for (const incident of incidents) {
  writeJson(join(incidentDir, `${incident.id}.json`), {
    license,
    attribution: "ChurchFireTracker, https://churchfiretracker.com",
    incident,
  });
}

function countBy(key) {
  const counts = {};
  for (const incident of incidents) {
    counts[incident[key]] = (counts[incident[key]] ?? 0) + 1;
  }
  return counts;
}

writeJson(join(apiDir, "stats.json"), {
  license,
  attribution: "ChurchFireTracker, https://churchfiretracker.com",
  incident_count: incidents.length,
  by_year: incidents.reduce((counts, incident) => {
    const year = incident.incident_date.slice(0, 4);
    counts[year] = (counts[year] ?? 0) + 1;
    return counts;
  }, {}),
  by_country: countBy("country_iso2"),
  by_type: countBy("incident_type"),
  by_cause: countBy("cause"),
});

function escapeXml(value) {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

function atomFeed(title, entries, selfUrl, feedId) {
  const updated =
    entries
      .map((entry) => entry.updated)
      .sort()
      .at(-1) ?? "2027-01-01T00:00:00Z";
  const items = entries
    .map(
      (entry) => `  <entry>
    <title>${escapeXml(entry.title)}</title>
    <link href="${entry.url}"/>
    <id>${entry.url}</id>
    <updated>${entry.updated}</updated>
    <summary>${escapeXml(entry.summary)}</summary>
  </entry>`,
    )
    .join("\n");
  return `<?xml version="1.0" encoding="utf-8"?>
<feed xmlns="http://www.w3.org/2005/Atom">
  <title>${escapeXml(title)}</title>
  <link href="${selfUrl}" rel="self"/>
  <updated>${updated}</updated>
  <id>${feedId}</id>
${items}
</feed>
`;
}

function countryFeedTitle(iso) {
  try {
    const name = new Intl.DisplayNames(["en"], { type: "region" }).of(iso.toUpperCase());
    return `ChurchFireTracker incidents in ${name ?? iso.toUpperCase()}`;
  } catch {
    return `ChurchFireTracker incidents in ${iso.toUpperCase()}`;
  }
}

const newest = [...incidents].sort((a, b) => b.incident_date.localeCompare(a.incident_date));
function entryFor(incident) {
  return {
    title: `${incident.church_name} (${incident.incident_date})`,
    url: `https://churchfiretracker.com/incident/${incident.id}/`,
    updated: `${incident.outcome_as_of ?? incident.incident_date}T00:00:00Z`,
    summary: incident.description,
  };
}

writeFileSync(
  join(root, "public", "feed.xml"),
  atomFeed(
    "ChurchFireTracker incidents",
    newest.map(entryFor),
    "https://churchfiretracker.com/feed.xml",
    "https://churchfiretracker.com/feed.xml",
  ),
);

const countries = [...new Set(incidents.map((incident) => incident.country_iso2.toLowerCase()))];
for (const iso of countries) {
  const subset = newest.filter((incident) => incident.country_iso2.toLowerCase() === iso);
  writeFileSync(
    join(feedDir, `${iso}.xml`),
    atomFeed(
      countryFeedTitle(iso),
      subset.map(entryFor),
      `https://churchfiretracker.com/feed/${iso}.xml`,
      `https://churchfiretracker.com/feed/${iso}.xml`,
    ),
  );
}

async function writeChangeLog() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  let rows = null;
  if (url && key) {
    const response = await fetch(
      `${url.replace(/\/$/, "")}/rest/v1/change_log?select=record_id,field,reason,changed_at&order=changed_at.desc`,
      { headers: { apikey: key, Authorization: `Bearer ${key}` } },
    );
    if (response.ok) rows = await response.json();
  }
  if (!rows) {
    rows = incidents.flatMap((incident) => [
      {
        record_id: incident.id,
        field: "status",
        reason:
          "Initial seed publication: linked sources support description, cause, and severity.",
        changed_at: null,
      },
    ]);
  }
  writeJson(join(root, "public", "data", "change_log.json"), { license, rows });
}

await writeChangeLog();
console.log(`Wrote public API, feeds, and change log for ${incidents.length} incidents`);
