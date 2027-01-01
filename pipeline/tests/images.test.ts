import { describe, expect, it } from "vitest";
import {
  decodeHtmlEntities,
  extractPreviewImage,
  isChurchCommonsSubject,
  isFreeLicense,
  isGenericPreviewUrl,
  isRepeatedPreviewUrl,
  isSiteDefaultPreview,
  looksLikeImageResponse,
} from "../../supabase/functions/_shared/images.ts";
import { parsePoint } from "../../supabase/functions/_shared/geo.ts";
import { BudgetExhaustedError, isBudgetExhausted } from "../../supabase/functions/_shared/http.ts";

describe("church image helpers", () => {
  it("accepts only free Commons licenses", () => {
    expect(isFreeLicense("CC0")).toBe(true);
    expect(isFreeLicense("Public domain")).toBe(true);
    expect(isFreeLicense("CC BY 4.0")).toBe(true);
    expect(isFreeLicense("CC BY-SA 3.0")).toBe(true);
    expect(isFreeLicense("CC BY-NC 4.0")).toBe(false);
    expect(isFreeLicense("All rights reserved")).toBe(false);
  });

  it("reads og:image and twitter:image from article HTML", () => {
    expect(extractPreviewImage(
      '<meta property="og:image" content="https://cdn.example/photo.jpg">',
      "https://news.example/story",
    )).toBe("https://cdn.example/photo.jpg");
    expect(extractPreviewImage(
      '<meta name="twitter:image" content="/preview.jpg">',
      "https://news.example/story",
    )).toBe("https://news.example/preview.jpg");
  });

  it("accepts only HTTP 200 image responses", () => {
    expect(looksLikeImageResponse(200, "image/jpeg")).toBe(true);
    expect(looksLikeImageResponse(200, "text/html")).toBe(false);
    expect(looksLikeImageResponse(404, "image/jpeg")).toBe(false);
  });

  it("treats budget exhaustion as a distinct error", () => {
    expect(isBudgetExhausted(new BudgetExhaustedError())).toBe(true);
    expect(isBudgetExhausted(new Error("nope"))).toBe(false);
  });

  it("parses PostGIS EWKB hex points from PostgREST", () => {
    const point = parsePoint("0101000020E6100000CDCCCCCCCCCC02400BD462F0306D4840");
    expect(point?.lon).toBeCloseTo(2.35, 5);
    expect(point?.lat).toBeCloseTo(48.853056, 5);
    expect(parsePoint("POINT(2.35 48.853056)")).toEqual({ lon: 2.35, lat: 48.853056 });
  });

  it("decodes HTML entities in preview URLs and rejects generic site images", () => {
    expect(decodeHtmlEntities("https://cdn.example/photo.jpg?a=1&amp;b=2")).toBe(
      "https://cdn.example/photo.jpg?a=1&b=2",
    );
    expect(isGenericPreviewUrl("https://www.justice.gov/themes/custom/usdoj_uswds/images/metatag-image--press-release.png")).toBe(true);
    expect(extractPreviewImage(
      '<meta property="og:image" content="https://cdn.example/logo.png">',
      "https://news.example/story",
    )).toBeNull();
    expect(extractPreviewImage(
      '<meta property="og:image" content="https://cdn.example/photo.jpg?x=1&amp;y=2">',
      "https://news.example/story",
    )).toBe("https://cdn.example/photo.jpg?x=1&y=2");
  });

  it("rejects outlet logos and default share images", () => {
    expect(isGenericPreviewUrl("https://media.rnztools.nz/rnz/image/upload/s--x--/v1/rnz-home-open-graph")).toBe(true);
    expect(isGenericPreviewUrl("https://static.files.bbci.co.uk/core/website/assets/static/news/images/metadata/poster-1024x576.png")).toBe(true);
    expect(isGenericPreviewUrl("https://cdn.indcatholicnews.com/img/social/fbimage.jpg")).toBe(true);
    expect(isGenericPreviewUrl("https://media.nbcnewyork.com/2024/05/Tile-NBC-New-York.png")).toBe(true);
    expect(isGenericPreviewUrl("https://cdn.example/photos/church-fire.jpg")).toBe(false);
    expect(extractPreviewImage(
      '<meta property="og:image" content="https://cdn.indcatholicnews.com/img/social/fbimage.jpg">',
      "https://www.indcatholicnews.com/news/1",
    )).toBeNull();
  });

  it("fully decodes named and numeric HTML entities in preview URLs", () => {
    expect(decodeHtmlEntities("https://cdn.example/photo.jpg?a=1&amp;b=2")).toBe("https://cdn.example/photo.jpg?a=1&b=2");
    expect(decodeHtmlEntities("https://cdn.example/photo.jpg?a=1&#038;b=2")).toBe("https://cdn.example/photo.jpg?a=1&b=2");
    expect(decodeHtmlEntities("https://cdn.example/photo.jpg?a=1&#38;b=2")).toBe("https://cdn.example/photo.jpg?a=1&b=2");
    expect(decodeHtmlEntities("https://cdn.example/photo.jpg?a=1&#x26;b=2")).toBe("https://cdn.example/photo.jpg?a=1&b=2");
    expect(extractPreviewImage(
      '<meta property="og:image" content="https://cdn.example/photo.jpg?x=1&#038;y=2">',
      "https://news.example/story",
    )).toBe("https://cdn.example/photo.jpg?x=1&y=2");
  });

  it("treats a preview reused across articles or churches as a site default", () => {
    const seen = new Map<string, Set<string>>();
    expect(isRepeatedPreviewUrl("https://cdn.example/default.jpg", "https://news.example/a", seen)).toBe(false);
    expect(isRepeatedPreviewUrl("https://cdn.example/default.jpg", "https://news.example/b", seen)).toBe(true);
    expect(isSiteDefaultPreview("https://cdn.example/default.jpg", [
      { image_url: "https://cdn.example/default.jpg", source_page_url: "https://news.example/a" },
      { image_url: "https://cdn.example/default.jpg", source_page_url: "https://other.example/b" },
    ])).toBe(true);
    expect(isSiteDefaultPreview("https://cdn.example/church.jpg", [
      { image_url: "https://cdn.example/church.jpg", source_page_url: "https://news.example/a" },
    ])).toBe(false);
  });

  it("keeps Commons files that depict the church and rejects other buildings", () => {
    expect(isChurchCommonsSubject(
      "File:Mission San Gabriel Arcangel.jpg",
      "The mission church",
      ["Category:Mission San Gabriel Arcángel"],
      "Mission San Gabriel Arcángel",
    )).toBe(true);
    expect(isChurchCommonsSubject(
      "File:Sangarbriel_cityhall.jpg",
      "San Gabriel City Hall",
      ["Category:City halls in California"],
      "Mission San Gabriel Arcángel",
    )).toBe(false);
    expect(isChurchCommonsSubject(
      "File:Town_hall_square.jpg",
      "The town hall",
      ["Category:Town halls"],
      "St Mary's Church",
    )).toBe(false);
    expect(isChurchCommonsSubject(
      "File:Unrelated_street.jpg",
      "A street scene",
      ["Category:Streets"],
      "St Mary's Church",
    )).toBe(false);
  });
});
