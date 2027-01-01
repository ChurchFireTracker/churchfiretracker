import { readFileSync } from "node:fs";
import { join } from "node:path";
import { parseIncidentCollection } from "./validate";
import type { IncidentCollection, IncidentFeature } from "./types";

export function readSnapshot(): IncidentCollection {
  const raw = readFileSync(join(process.cwd(), "public", "data", "incidents.geojson"), "utf8");
  const collection = parseIncidentCollection(JSON.parse(raw));
  if (!collection) {
    throw new Error("Snapshot is not a valid incident collection");
  }
  return collection;
}

export function snapshotIncident(id: string): IncidentFeature | null {
  return readSnapshot().features.find((feature) => feature.id === id) ?? null;
}

export function lastUpdatedDate(collection: IncidentCollection): string | null {
  const dates = collection.features.flatMap((feature) => {
    const values = [feature.properties.outcome_as_of, feature.properties.incident_date];
    for (const source of feature.properties.sources) {
      if (source.published_at) values.push(source.published_at);
    }
    return values.filter((value): value is string => Boolean(value));
  });
  dates.sort();
  return dates.at(-1) ?? null;
}
