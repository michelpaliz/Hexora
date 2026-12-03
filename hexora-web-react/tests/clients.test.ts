import { describe, it, expect } from "vitest";
import { parseClients } from "../src/features/clients/contracts";
describe("client API contract", () => {
  it("accepts nullable contact and billing data without inventing fields", () => {
    const [client] = parseClients(
      [
        {
          _id: "c1",
          groupId: "g1",
          name: "Client",
          isActive: true,
          contact: null,
          billing: { legalName: null },
        },
      ],
      "g1",
    );
    expect(client.id).toBe("c1");
    expect(client.contact).toBeNull();
    expect(client.billing?.legalName).toBeNull();
  });
  it("rejects mixed-business results", () => {
    expect(() =>
      parseClients(
        [{ _id: "c1", groupId: "g2", name: "Client", isActive: true }],
        "g1",
      ),
    ).toThrow("Business scope mismatch");
  });
  it("requires identity and active status", () => {
    expect(() =>
      parseClients([{ groupId: "g1", name: "Client" }], "g1"),
    ).toThrow();
  });
});
