import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { scoreCandidate } from "../src/score.ts";

const fixture = JSON.parse(
  readFileSync(new URL("./fixtures/scoring.json", import.meta.url), "utf8"),
) as {
  keep: Array<{ title: string; snippet: string; type: string }>;
  drop: Array<{ title: string; reason: string }>;
};

describe("relevance scoring", () => {
  it("keeps church damage reports and detects the incident type", () => {
    for (const row of fixture.keep) {
      const result = scoreCandidate(row);
      expect(result.keep).toBe(true);
      expect(result.detectedIncidentType).toBe(row.type);
      expect(result.score).toBeGreaterThan(0.4);
    }
  });

  it("drops metaphors, sports, surnames, threats, and no-damage items", () => {
    for (const row of fixture.drop) {
      const result = scoreCandidate({ title: row.title });
      expect(result.keep).toBe(false);
      expect(result.dropReason).toBe(row.reason);
    }
  });
});
