import { describe, expect, it } from "vitest";
import {
  extractPreviewImage,
  isFreeLicense,
  looksLikeImageResponse,
} from "../../supabase/functions/_shared/images.ts";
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
});
