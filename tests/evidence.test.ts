import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { highestTier, sourcesForField } from "../src/lib/evidence.ts";
import type { IncidentCollection } from "../src/lib/types.ts";

const collection = JSON.parse(
  readFileSync(new URL("../public/data/incidents.geojson", import.meta.url), "utf8"),
) as IncidentCollection;

test("field citations use only sources whose supports include that field", () => {
  const incident = collection.features.find((feature) => feature.id === "inc_001");
  assert.ok(incident);
  assert.equal(sourcesForField(incident.properties.sources, "cause").length, 1);
  assert.equal(sourcesForField(incident.properties.sources, "location").length, 0);
  assert.equal(highestTier(incident.properties.sources), "news");
});

test("official statements raise the incident evidence tier", () => {
  const incident = collection.features.find((feature) => feature.id === "inc_003");
  assert.ok(incident);
  assert.equal(highestTier(incident.properties.sources), "official");
});
