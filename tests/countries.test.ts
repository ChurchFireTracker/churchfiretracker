import assert from "node:assert/strict";
import test from "node:test";
import { countryName } from "../src/lib/countries.ts";

test("country codes render as full English names", () => {
  assert.equal(countryName("IE"), "Ireland");
  assert.equal(countryName("SY"), "Syria");
  assert.equal(countryName("GB"), "United Kingdom");
  assert.equal(countryName("NZ"), "New Zealand");
});
