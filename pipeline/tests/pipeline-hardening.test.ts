import { describe, expect, it } from "vitest";
import { feedTasks } from "../../supabase/functions/_shared/feeds.ts";
import { retryWaitMs, waitExceedsBudget } from "../../supabase/functions/_shared/http.ts";
import { feedItemHash, resumeHitIndex } from "../../supabase/functions/_shared/resume.ts";

describe("pipeline hardening helpers", () => {
  it("builds Google News feeds before GDELT feeds", () => {
    const tasks = feedTasks();
    const firstGdelt = tasks.findIndex((task) => task.kind === "gdelt");
    const lastGnews = tasks.map((task) => task.kind).lastIndexOf("gnews");
    expect(firstGdelt).toBeGreaterThan(0);
    expect(lastGnews).toBeGreaterThanOrEqual(0);
    expect(lastGnews).toBeLessThan(firstGdelt);
    expect(tasks.slice(0, firstGdelt).every((task) => task.kind === "gnews")).toBe(true);
    expect(tasks.slice(firstGdelt).every((task) => task.kind === "gdelt")).toBe(true);
  });

  it("caps Retry-After and backoff at 10 seconds", () => {
    expect(retryWaitMs("30", 0)).toBe(10_000);
    expect(retryWaitMs(null, 4)).toBe(10_000);
    expect(retryWaitMs("2", 0)).toBe(2_000);
  });

  it("treats a wait that exceeds the remaining budget as exhausted", () => {
    expect(waitExceedsBudget(5_000, 1_000, 0)).toBe(true);
    expect(waitExceedsBudget(500, 10_000, 0)).toBe(false);
  });

  it("resumes just after the last processed item hash", () => {
    const hashes = ["aaa", "bbb", "ccc", "ddd"].map((value) => feedItemHash(`https://example.com/${value}`));
    expect(resumeHitIndex(hashes, hashes[1], 0)).toBe(2);
    expect(resumeHitIndex(hashes, "missing", 3)).toBe(3);
    expect(resumeHitIndex(hashes, null, 1)).toBe(1);
  });
});
