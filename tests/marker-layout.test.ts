import assert from "node:assert/strict";
import test from "node:test";
import {
  fanSpacingPx,
  groupByOverlap,
  nearestMarkerId,
  overlapKey,
  spiralOffset,
} from "../src/lib/marker-layout.ts";

test("near-identical coordinates share an overlap group", () => {
  assert.equal(overlapKey(-86.78444, 36.16589), overlapKey(-86.7841, 36.1657));
  const groups = groupByOverlap([
    { id: "inc_b", lon: -86.78444, lat: 36.16589 },
    { id: "inc_a", lon: -86.7842, lat: 36.1658 },
    { id: "inc_c", lon: 2.35, lat: 48.85 },
  ]);
  const paired = groups.find((group) => group.length === 2);
  assert.deepEqual(
    paired?.map((item) => item.id),
    ["inc_a", "inc_b"],
  );
});

test("spiral offsets are deterministic and collapse at close zoom", () => {
  assert.deepEqual(spiralOffset(0, 1, 14), { x: 0, y: 0 });
  assert.deepEqual(spiralOffset(2, 4, 0), { x: 0, y: 0 });
  const first = spiralOffset(1, 4, 14);
  const second = spiralOffset(1, 4, 14);
  assert.deepEqual(first, second);
  assert.notEqual(first.x, 0);
  assert.equal(fanSpacingPx(80_000), 0);
  assert.ok(fanSpacingPx(16_500_000) > 0);
});

test("nearest marker wins inside the touch radius", () => {
  const markers = [
    { id: "inc_far", x: 80, y: 80, visible: true },
    { id: "inc_near", x: 12, y: 10, visible: true },
    { id: "inc_hidden", x: 11, y: 10, visible: false },
  ];
  assert.equal(nearestMarkerId({ x: 10, y: 10 }, markers, 24), "inc_near");
  assert.equal(nearestMarkerId({ x: 200, y: 200 }, markers, 24), null);
});
