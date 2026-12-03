import { describe, expect, it } from "vitest";
import {
  parseServices,
  formatDuration,
} from "../src/features/services/contracts";
const service = {
  _id: "s1",
  groupId: "g1",
  name: "Garden",
  isActive: true,
  defaultMinutes: null,
};
const page = { items: [service], total: 1, limit: 50, skip: 0, hasMore: false };
describe("service contracts", () => {
  it("preserves missing duration and optional legacy fields", () => {
    expect(parseServices(page, "g1").items[0].defaultMinutes).toBeNull();
    expect(formatDuration(null, "en")).toBe("—");
    expect(formatDuration(90, "en")).toBe("90 min");
  });
  it("rejects other businesses", () => {
    expect(() => parseServices(page, "g2")).toThrow("Business scope mismatch");
  });
  it("requires pagination metadata and valid durations", () => {
    expect(() => parseServices([service], "g1")).toThrow();
    expect(() =>
      parseServices(
        { ...page, items: [{ ...service, defaultMinutes: -1 }] },
        "g1",
      ),
    ).toThrow();
  });
});
