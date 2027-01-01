import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { fieldStrength, sourceStrengthRows } from "../src/lib/source-strength.ts";
import type { IncidentCollection } from "../src/lib/types.ts";

const collection = JSON.parse(
  readFileSync(new URL("../public/data/incidents.geojson", import.meta.url), "utf8"),
) as IncidentCollection;

test("source strength is derived only from linked supports and source types", () => {
  const notreDame = collection.features.find((feature) => feature.id === "inc_001");
  assert.ok(notreDame);
  assert.equal(fieldStrength(notreDame.properties.sources, "cause"), "news");
  assert.equal(fieldStrength(notreDame.properties.sources, "history"), "none");

  const portBarre = collection.features.find((feature) => feature.id === "inc_003");
  assert.ok(portBarre);
  assert.equal(fieldStrength(portBarre.properties.sources, "cause"), "official");

  const grossroehrsdorf = collection.features.find((feature) => feature.id === "inc_010");
  assert.ok(grossroehrsdorf);
  assert.equal(fieldStrength(grossroehrsdorf.properties.sources, "cause"), "official");

  const rows = sourceStrengthRows(notreDame.properties.sources);
  assert.equal(rows.length, 6);
  assert.ok(rows.every((row) => ["court", "official", "news", "none"].includes(row.strength)));
});
