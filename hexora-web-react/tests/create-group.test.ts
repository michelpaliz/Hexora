import { describe, it, expect } from "vitest";
import {
  emptyGroupAnswers,
  groupCreationPayload,
  validInvitations,
} from "../src/features/groups/create-group-contracts";
const valid = () => ({
  ...emptyGroupAnswers("en"),
  name: " Garden ",
  legalName: "Garden Ltd",
  taxId: "VAT1",
  addressStreet: "Street",
  addressCity: "City",
  addressPostalCode: "12345",
});
describe("group creation compatibility", () => {
  it("keeps existing ownership, billing and invitation contracts", () => {
    const body = groupCreationPayload(
      {
        ...valid(),
        invitations: [{ email: " A@Example.com ", role: "co-admin" }],
        sector: "gardening_maintenance",
        activities: "Pools, Gardens, Pools",
      },
      "owner",
    );
    expect(body).toMatchObject({
      name: "Garden",
      ownerId: "owner",
      userIds: ["owner"],
      userRoles: { owner: "owner" },
      businessActivities: ["Pools", "Gardens"],
      billingProfile: { currency: "EUR", vatRate: 21, language: "en" },
      invitations: [{ email: "a@example.com", role: "co-admin" }],
    });
    expect(body).not.toHaveProperty("features");
  });
  it("rejects incomplete fiscal information and duplicate invitations", () => {
    expect(() =>
      groupCreationPayload(emptyGroupAnswers("es"), "owner"),
    ).toThrow();
    expect(
      validInvitations({
        ...valid(),
        invitations: [
          { email: "a@example.com", role: "member" },
          { email: "A@example.com", role: "admin" },
        ],
      }),
    ).toBe(false);
    expect(() =>
      groupCreationPayload({ ...valid(), sector: "invented" }, "owner"),
    ).toThrow();
    expect(() =>
      groupCreationPayload(
        {
          ...valid(),
          activities: Array.from({ length: 13 }, (_, i) => String(i)).join(","),
        },
        "owner",
      ),
    ).toThrow();
  });
});
