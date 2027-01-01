import assert from "node:assert/strict";
import test from "node:test";
import { publicDataNotes } from "../src/lib/public-notes.ts";
import { clipDescription, schemaStartDate } from "../src/lib/seo.ts";

test("internal data notes stay hidden unless marked public", () => {
  assert.equal(publicDataNotes("Cause: confirmed_criminal because sources say so."), null);
  assert.equal(
    publicDataNotes("Public: The date is known only to the month."),
    "The date is known only to the month.",
  );
});

test("public notes map raw enums to labels", () => {
  assert.equal(
    publicDataNotes("Public: classified as major_damage with confirmed_criminal cause."),
    "classified as major damage with confirmed criminal act cause.",
  );
});

test("meta descriptions stay within 160 characters", () => {
  const clipped = clipDescription("A".repeat(40) + " " + "word ".repeat(40));
  assert.ok(clipped.length <= 160);
});

test("JSON-LD dates follow date precision", () => {
  assert.equal(schemaStartDate("2019-09-01", "month"), "2019-09");
  assert.equal(schemaStartDate("2019-09-01", "year"), "2019");
  assert.equal(schemaStartDate("2019-09-15", "day"), "2019-09-15");
});
