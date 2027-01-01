import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { isGoogleNewsUrl, normalizeUrl, urlHash } from "../src/url.ts";

const fixture = JSON.parse(
  readFileSync(new URL("./fixtures/urls.json", import.meta.url), "utf8"),
) as { tracking: string; normalized: string; google: string };

describe("URL normalization", () => {
  it("strips tracking params, default ports, fragments, and trailing slashes", () => {
    expect(normalizeUrl(fixture.tracking)).toBe(fixture.normalized);
  });

  it("hashes the normalized URL, so tracking variants collide", () => {
    expect(urlHash(fixture.tracking)).toBe(urlHash(fixture.normalized));
    expect(urlHash(fixture.tracking)).toMatch(/^[a-f0-9]{64}$/);
  });

  it("detects Google News redirect URLs", () => {
    expect(isGoogleNewsUrl(fixture.google)).toBe(true);
    expect(isGoogleNewsUrl(fixture.normalized)).toBe(false);
  });
});
