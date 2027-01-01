import { describe, expect, it } from "vitest";
import { assignClusters, jaccard, sameCluster, titleTokens } from "../src/cluster.ts";

describe("dedupe and clustering", () => {
  it("clusters near-duplicate titles from the same day and place", () => {
    const a = {
      title: "Fire destroys historic church in Nantes - Local Paper",
      publishedAt: "2020-07-18T08:00:00Z",
      placeText: "Nantes",
    };
    const b = {
      title: "Historic church in Nantes destroyed by fire",
      publishedAt: "2020-07-18T18:00:00Z",
      placeText: "Nantes",
    };
    expect(jaccard(titleTokens(a.title), titleTokens(b.title))).toBeGreaterThan(0.5);
    expect(sameCluster(a, b)).toBe(true);
    const clustered = assignClusters([a, b]);
    expect(clustered[0]?.clusterKey).toBe(clustered[1]?.clusterKey);
  });

  it("does not cluster the same headline on different days", () => {
    expect(sameCluster(
      { title: "Church fire in Nantes", publishedAt: "2020-07-18", placeText: "Nantes" },
      { title: "Church fire in Nantes", publishedAt: "2020-07-28", placeText: "Nantes" },
    )).toBe(false);
  });
});
