import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import {
  WIKIDATA_IDS,
  buildCauseOfDestructionQuery,
  buildConservationQuery,
  buildSignificantEventQuery,
  hitsToCandidates,
  parseSparqlResults,
  type SparqlResponse,
} from "../ingest/wikidata.ts";

const fixture = JSON.parse(
  readFileSync(new URL("./fixtures/wikidata-sparql.json", import.meta.url), "utf8"),
) as SparqlResponse;

describe("Wikidata SPARQL ingest", () => {
  it("uses verified property and item IDs in every query", () => {
    const queries = [
      buildSignificantEventQuery(),
      buildCauseOfDestructionQuery(),
      buildConservationQuery(),
    ];
    for (const query of queries) {
      expect(query).toContain(`wd:${WIKIDATA_IDS.churchBuilding}`);
      expect(query).toContain(`wd:${WIKIDATA_IDS.placeOfWorship}`);
      expect(query).toContain(`wd:${WIKIDATA_IDS.christianity}`);
      expect(query).toContain("2000-01-01T00:00:00Z");
      expect(query).toContain("pr:P854");
    }
    expect(buildSignificantEventQuery()).toContain("p:P793");
    expect(buildCauseOfDestructionQuery()).toContain("p:P770");
    expect(buildConservationQuery()).toContain("p:P5816");
    expect(WIKIDATA_IDS.causeOfDestruction).toBe("P770");
  });

  it("parses a SPARQL JSON fixture, drops pre-2000 dates, and merges refs", () => {
    const hits = parseSparqlResults(fixture);
    expect(hits).toHaveLength(1);
    expect(hits[0]?.qid).toBe("Q435812");
    expect(hits[0]?.lat).toBeCloseTo(59.003917);
    expect(hits[0]?.lon).toBeCloseTo(14.204011);
    expect(hits[0]?.refs).toEqual([
      "https://example.org/sodra-rada-fire",
      "https://example.org/sodra-rada-second-source",
    ]);
    expect(hits[0]?.enwiki).toContain("wikipedia.org");
  });

  it("writes discovery-only candidates with feed=wikidata", () => {
    const hits = parseSparqlResults(fixture);
    const [candidate] = hitsToCandidates(hits, [], []);
    expect(candidate?.feed).toBe("wikidata");
    expect(candidate?.url).toBe("https://www.wikidata.org/wiki/Q435812");
    expect(candidate?.refs).toMatchObject({ discovery_only: true, publishable: false });
    expect(candidate?.snippet).toContain("not publishable sources");
  });
});
