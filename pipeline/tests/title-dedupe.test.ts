import { describe, expect, it } from "vitest";
import {
  isSyndicationDuplicate,
  normalizeTitle,
  storedNormalizedTitle,
} from "../src/title-dedupe.ts";

describe("syndication title dedupe", () => {
  it("normalizes syndicated copies that only differ by outlet suffix", () => {
    const copies = [
      "Pelham Church Launches 500000 Dollar Fire Recovery Fund - bsinews.id",
      "Pelham Church Launches 500000 Dollar Fire Recovery Fund - Demokratis.co.id",
      "Pelham Church Launches 500000 Dollar Fire Recovery Fund - Peradaban.id",
    ];
    const normalized = copies.map((title) => normalizeTitle(title));
    expect(new Set(normalized).size).toBe(1);
    expect(normalized[0]).toBe("pelham church launches 500000 dollar fire recovery fund");
  });

  it("treats the same normalized title as a duplicate", () => {
    const known = [normalizeTitle("Pelham Church Launches 500000 Dollar Fire Recovery Fund - bsinews.id")];
    expect(isSyndicationDuplicate(
      "Pelham Church Launches 500000 Dollar Fire Recovery Fund - Peradaban.id",
      known,
    )).toBe(true);
  });

  it("treats very high token overlap as a duplicate", () => {
    const known = [normalizeTitle("Historic church in Nantes destroyed by fire")];
    expect(isSyndicationDuplicate("Historic church in Nantes destroyed by fire today", known)).toBe(true);
  });

  it("does not collapse different Pelham headlines", () => {
    const known = [normalizeTitle("Pelham Church Launches 500000 Dollar Fire Recovery Fund - bsinews.id")];
    expect(isSyndicationDuplicate(
      "Pelham Church Seeks $500000 After Christmas Eve Fire - cwibc.co.id",
      known,
    )).toBe(false);
  });

  it("recomputes a stored title when refs has no normalized_title", () => {
    expect(storedNormalizedTitle("Church Fire - Local Paper", null)).toBe("church fire");
    expect(storedNormalizedTitle("Ignored", { normalized_title: "church fire" })).toBe("church fire");
  });

  it("strips combining marks after NFKD so eglise matches", () => {
    expect(normalizeTitle("Église incendiée - Journal")).toBe("eglise incendiee");
    expect(normalizeTitle("eglise incendiee")).toBe("eglise incendiee");
  });
});
