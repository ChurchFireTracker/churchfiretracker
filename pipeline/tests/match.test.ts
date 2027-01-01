import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { haversineMeters, matchChurchAndIncident } from "../src/match.ts";

const fixture = JSON.parse(
  readFileSync(new URL("./fixtures/matching.json", import.meta.url), "utf8"),
) as {
  churches: Array<{ id: string; name: string; city: string; lat: number; lon: number }>;
  incidents: Array<{ id: string; church_id: string; incident_date: string }>;
};

describe("church and incident matching", () => {
  it("matches a nearby church within 2 km and an incident within 10 days", () => {
    const result = matchChurchAndIncident(
      {
        title: "Fire at Nantes Cathedral",
        placeText: "Nantes",
        lat: 47.2181,
        lon: -1.5507,
        publishedAt: "2020-07-20",
      },
      fixture.churches,
      fixture.incidents,
    );
    expect(result.churchId).toBe("ch_002");
    expect(result.incidentId).toBe("inc_002");
    expect(result.distanceMeters).toBeLessThan(2000);
  });

  it("does not match a church more than 2 km away without a strong name hit", () => {
    const distance = haversineMeters(47.218, -1.5508, 48.853056, 2.35);
    expect(distance).toBeGreaterThan(2000);
    const result = matchChurchAndIncident(
      {
        title: "Parish hall meeting notes",
        lat: 47.3,
        lon: -1.4,
        publishedAt: "2020-07-20",
      },
      fixture.churches,
      fixture.incidents,
    );
    expect(result.churchId).toBeNull();
  });
});
