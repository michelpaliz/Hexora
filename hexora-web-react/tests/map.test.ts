import { describe, it, expect } from "vitest";
import { locationsSchema, tokenSchema } from "../src/features/map/contracts";
describe("business map contracts", () => {
  it("accepts Flutter's nested service locations and response envelopes", () => {
    const row = { client: { _id: "c1", name: "Garden", serviceLocation: {
      latitude: "38.84", longitude: "0.1", label: "Saved address",
    } } };
    for (const payload of [[row], {locations: [row]}, {clients: [row]}, {items: [row]}, {data: {locations: [row]}}]) {
      expect(locationsSchema.parse(payload).clients).toEqual([
        {id: "c1", name: "Garden", latitude: 38.84, longitude: 0.1, label: "Saved address"},
      ]);
    }
  });
  it("accepts client IDs and excludes disabled service locations", () => {
    expect(locationsSchema.parse({locations: [
      {clientId: "c1", clientName: "Garden", location: {latitude: 0, longitude: 0}},
      {clientId: "c2", latitude: 1, longitude: 1, isEnabled: false},
      {clientId: "c3", latitude: 1, longitude: 1, radiusMeters: 0},
    ]}).clients.map((row) => row.id)).toEqual(["c1"]);
    expect(() => locationsSchema.parse({unexpected: []})).toThrow();
  });
  it("accepts zero coordinates without fabricating a location", () => {
    expect(
      locationsSchema.parse({
        clients: [{ id: "c", name: "Client", latitude: 0, longitude: 0 }],
      }).clients[0].latitude,
    ).toBe(0);
  });
  it("rejects malformed or out of range positions", () => {
    expect(() =>
      locationsSchema.parse({
        clients: [{ id: "c", name: "Client", latitude: 91, longitude: 0 }],
      }),
    ).toThrow();
    expect(() =>
      locationsSchema.parse({
        clients: [{ id: "c", name: "Client", latitude: 0 }],
      }),
    ).toThrow();
  });
  it("requires token expiry metadata", () => {
    expect(() =>
      tokenSchema.parse({
        accessToken: "test",
        clientId: "id",
        expiresAt: "invalid",
      }),
    ).toThrow();
  });
});
