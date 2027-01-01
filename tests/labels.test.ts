import assert from "node:assert/strict";
import test from "node:test";
import { accidentalAllowed, causeLabel, incidentTypeLabel } from "../src/lib/labels.ts";

test("fire causes use arson labels", () => {
  assert.equal(causeLabel("confirmed_criminal", "fire"), "Confirmed arson");
  assert.equal(causeLabel("suspected_criminal", "fire"), "Suspected arson");
  assert.equal(causeLabel("accidental", "fire"), "Accidental");
  assert.equal(causeLabel("undetermined", "fire"), "Undetermined");
});

test("non-fire causes use criminal-act labels", () => {
  for (const incidentType of ["explosion", "vandalism", "break_in_theft"] as const) {
    assert.equal(causeLabel("confirmed_criminal", incidentType), "Confirmed criminal act");
    assert.equal(causeLabel("suspected_criminal", incidentType), "Suspected criminal act");
    assert.equal(causeLabel("undetermined", incidentType), "Undetermined");
  }
  assert.equal(causeLabel("accidental", "explosion"), "Accidental");
});

test("mixed views use combined cause labels", () => {
  assert.equal(causeLabel("confirmed_criminal"), "Confirmed arson or criminal act");
  assert.equal(causeLabel("suspected_criminal", ""), "Suspected arson or criminal act");
});

test("incident type labels and accidental scope", () => {
  assert.equal(incidentTypeLabel("break_in_theft"), "Break-in or theft");
  assert.equal(accidentalAllowed("fire"), true);
  assert.equal(accidentalAllowed("explosion"), true);
  assert.equal(accidentalAllowed("vandalism"), false);
  assert.equal(accidentalAllowed("break_in_theft"), false);
});
