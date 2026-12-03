import { expect, it } from "vitest";
import { servicePayload } from "../src/features/services/contracts";
const values = {
  name: " Garden ",
  minutes: "",
  color: "#3b82f6",
  environment: "outdoor",
  weather: "true",
  active: "false",
};
it("preserves optional and zero durations and weather/active settings", () => {
  expect(servicePayload(values)).toEqual({
    name: "Garden",
    defaultMinutes: null,
    color: "#3b82f6",
    workEnvironment: "outdoor",
    weatherSensitive: true,
    isActive: false,
  });
  expect(servicePayload({ ...values, minutes: "0" }).defaultMinutes).toBe(0);
});
it("rejects blank names, fractional/negative duration and invalid colors", () => {
  for (const patch of [
    { name: " " },
    { minutes: "-1" },
    { minutes: "1.5" },
    { color: "red" },
  ])
    expect(() => servicePayload({ ...values, ...patch })).toThrow();
});
it("does not overwrite an unspecified legacy environment", () => {
  expect(
    servicePayload({ ...values, environment: "unspecified" }),
  ).not.toHaveProperty("workEnvironment");
});
