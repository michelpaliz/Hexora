import { describe, it, expect } from "vitest";
import {
  billingPayload,
  billingValues,
  businessSetup,
  groupUpload,
  identityPayload,
  normalizeWebsite,
  parseBusiness,
  postalAutofill,
} from "../src/features/dashboard/business-profile-contracts";
import { parseBilling } from "../src/features/dashboard/contracts";
const profile = {
  groupId: "g1",
  legalName: "Legal",
  taxId: "B123",
  addressStreet: "Street",
  addressCity: "City",
  addressProvince: "Province",
  addressPostalCode: "12345",
  addressCountry: "Spain",
  logoUrl: "logo",
  invoiceLayout: "compact",
  vatRate: 0,
  documentFontScale: 1.2,
  iban: "ES123",
  language: "en",
};
describe("Flutter business profile parity", () => {
  it("separates optional recommendations from fiscal blockers and server incomplete state", () => {
    const group = { _id: "g1", name: "Garden" };
    expect(businessSetup(group, profile)).toMatchObject({
      state: "complete",
      critical: [],
      optional: ["website", "photo", "description"],
    });
    expect(
      businessSetup(group, { ...profile, isComplete: false }).critical,
    ).toContain("review");
    expect(
      businessSetup(group, { ...profile, addressProvince: "" }).state,
    ).toBe("attention");
    expect(businessSetup(group, null).state).toBe("incomplete");
  });
  it("retains billing defaults, branding and banking when updating contact details", () => {
    const parsed = parseBilling(profile, "g1");
    const payload = billingPayload("g1", {
      ...billingValues(parsed),
      email: "hello@example.com",
      website: "example.com",
    });
    expect(payload).toMatchObject({
      invoiceLayout: "compact",
      vatRate: 0,
      documentFontScale: 1.2,
      iban: "ES123",
      language: "en",
      website: "https://example.com/",
      email: "hello@example.com",
    });
    expect(payload).not.toHaveProperty("isComplete");
  });
  it("rejects unsafe URLs, invalid financial defaults and cross-business records", () => {
    for (const value of [
      "javascript:alert(1)",
      "data:text/html,test",
      "https://user:pass@example.com",
    ])
      expect(() => normalizeWebsite(value)).toThrow();
    expect(normalizeWebsite("")).toBeNull();
    expect(() =>
      billingPayload("g1", { ...billingValues(profile), vatRate: "101" }),
    ).toThrow();
    expect(() => parseBilling(profile, "g2")).toThrow();
    expect(() => parseBusiness({ _id: "g2", name: "Other" }, "g1")).toThrow();
  });
  it("preserves canonical group configuration while omitting server-managed fields", () => {
    const payload = identityPayload(
      {
        _id: "g1",
        name: "Old",
        userRoles: { u1: "owner" },
        userIds: ["u1"],
        businessSector: "gardening_maintenance",
        businessActivities: ["Gardening"],
        businessHours: { timezone: "Europe/Madrid" },
        subscription: { status: "active" },
      },
      "g1",
      " New ",
      " Description ",
    );
    expect(payload).toMatchObject({
      name: "New",
      description: "Description",
      businessSector: "gardening_maintenance",
      businessHours: { timezone: "Europe/Madrid" },
      userRoles: { u1: "owner" },
    });
    expect(payload).not.toHaveProperty("subscription");
  });
  it("accepts only scoped group uploads to trusted blob storage", () => {
    expect(
      groupUpload(
        {
          uploadUrl:
            "https://fixture.blob.core.windows.net/media/groups/g1/photo.jpg?sig=fixture",
          blobName: "groups/g1/photo.jpg",
        },
        "g1",
      ).blobName,
    ).toBe("groups/g1/photo.jpg");
    expect(() =>
      groupUpload(
        {
          uploadUrl: "https://evil.example/upload",
          blobName: "groups/g1/photo.jpg",
        },
        "g1",
      ),
    ).toThrow();
    expect(() =>
      groupUpload(
        {
          uploadUrl: "https://fixture.blob.core.windows.net/a",
          blobName: "groups/g2/photo.jpg",
        },
        "g1",
      ),
    ).toThrow();
  });
});

it("Spanish postal autofill matches Flutter and preserves foreign addresses", () => {
  expect(postalAutofill("03700", "")).toEqual({ addressProvince: "Alicante", addressCountry: "España" });
  expect(postalAutofill("28 001", "Spain")).toEqual({ addressProvince: "Madrid" });
  expect(postalAutofill("75001", "France")).toEqual({});
  expect(postalAutofill("99999", "España")).toEqual({});
});
