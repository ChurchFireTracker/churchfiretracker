import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import test from "node:test";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");

function seedIds() {
  const text = readFileSync(join(root, "data/seed/incidents.csv"), "utf8");
  return text
    .trim()
    .split("\n")
    .slice(1)
    .map((line) => line.split(",")[0])
    .filter(Boolean);
}

test("published snapshot is a complete sourced collection, not the seed-only set", () => {
  const collection = JSON.parse(readFileSync(join(root, "public/data/incidents.geojson"), "utf8"));
  assert.equal(collection.type, "FeatureCollection");
  assert.ok(collection.features.length > seedIds().length);

  const ids = new Set(collection.features.map((feature) => feature.id));
  for (const id of seedIds()) {
    assert.ok(ids.has(id), `missing seed incident ${id}`);
  }

  for (const feature of collection.features) {
    const props = feature.properties;
    assert.equal(feature.geometry.type, "Point");
    assert.ok(props.church_name);
    assert.ok(props.description);
    assert.ok(props.sources.length > 0);
    const supports = new Set(props.sources.flatMap((source) => source.supports));
    assert.ok(supports.has("description"));
    assert.ok(supports.has("cause"));
    assert.ok(supports.has("severity"));
    for (const source of props.sources) {
      assert.ok(source.publisher);
      assert.ok(source.title);
      assert.ok(source.url);
      assert.ok(source.source_type);
    }
  }
});
