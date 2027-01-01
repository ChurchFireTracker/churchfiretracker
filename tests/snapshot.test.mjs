import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import test from "node:test";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");

test("published snapshot contains the 15 seed incidents with sources", () => {
  const collection = JSON.parse(readFileSync(join(root, "public/data/incidents.geojson"), "utf8"));
  assert.equal(collection.type, "FeatureCollection");
  assert.equal(collection.features.length, 15);

  const ids = collection.features.map((feature) => feature.id).sort();
  assert.deepEqual(ids, [
    "inc_001",
    "inc_002",
    "inc_003",
    "inc_004",
    "inc_005",
    "inc_006",
    "inc_007",
    "inc_008",
    "inc_009",
    "inc_010",
    "inc_011",
    "inc_012",
    "inc_013",
    "inc_014",
    "inc_015",
  ]);

  const causes = {};
  for (const feature of collection.features) {
    causes[feature.properties.cause] = (causes[feature.properties.cause] || 0) + 1;
  }
  assert.deepEqual(causes, {
    confirmed_criminal: 6,
    suspected_criminal: 2,
    accidental: 5,
    undetermined: 2,
  });

  for (const feature of collection.features) {
    const props = feature.properties;
    assert.equal(feature.geometry.type, "Point");
    assert.ok(props.church_name);
    assert.equal(props.incident_type, "fire");
    assert.ok(
      ["confirmed_criminal", "suspected_criminal", "accidental", "undetermined"].includes(
        props.cause,
      ),
    );
    assert.ok(props.description);
    assert.ok(props.sources.length > 0);
    const supports = new Set(props.sources.flatMap((source) => source.supports));
    assert.ok(supports.has("description"));
    assert.ok(supports.has("cause"));
    assert.ok(supports.has("severity"));
    assert.equal(props.history_note, null);
    for (const source of props.sources) {
      assert.ok(source.publisher);
      assert.ok(source.title);
      assert.ok(source.url);
      assert.ok(source.source_type);
    }
  }
});
