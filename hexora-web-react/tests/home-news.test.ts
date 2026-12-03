import { it, expect } from "vitest";
import {
  homeNewsSchema,
  newsCategory,
  newsHasNextPage,
  safeHttpsUrl,
} from "../src/features/dashboard/home-data";

it("maps only exact backend announcement categories", () => {
  expect(newsCategory("feature")).toBe("feature");
  expect(newsCategory("improvement")).toBe("improvement");
  expect(newsCategory("bug_fix")).toBe("fix");
  expect(newsCategory("security")).toBe("security");
  expect(newsCategory("maintenance")).toBe("notice");
  expect(newsCategory("general")).toBe("general");
  for (const missing of [undefined, null, "", "Feature", "fix", "toString"])
    expect(newsCategory(missing)).toBeNull();
});

it("accepts legacy announcement payloads without optional fields", () => {
  const parsed = homeNewsSchema.parse({
    announcements: [{ title: "T", description: "D", content: "C" }],
  });
  expect(parsed.announcements[0].category).toBeUndefined();
  expect(parsed.pagination).toBeUndefined();
});

it("uses server page counts when available and falls back to page fullness", () => {
  const rows = Array.from({ length: 6 }, () => ({}));
  expect(newsHasNextPage({ announcements: rows, pagination: { pages: 2 } }, 1, 6)).toBe(true);
  expect(newsHasNextPage({ announcements: rows, pagination: { pages: 2 } }, 2, 6)).toBe(false);
  expect(newsHasNextPage({ announcements: rows }, 1, 6)).toBe(true);
  expect(newsHasNextPage({ announcements: rows.slice(1) }, 1, 6)).toBe(false);
});

it("only exposes HTTPS announcement media", () => {
  expect(safeHttpsUrl("https://cdn.example.com/a.png")).toBe(
    "https://cdn.example.com/a.png",
  );
  for (const unsafe of ["http://x.test/a.png", "javascript:alert(1)", "data:image/png;base64,AA", "/relative", "", null])
    expect(safeHttpsUrl(unsafe)).toBeNull();
});
