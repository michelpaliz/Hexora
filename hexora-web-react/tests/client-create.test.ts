import { describe, it, expect } from "vitest";
import {
  clientCreatePayload,
  clientLocationPayload,
} from "../src/features/clients/create-contracts";
describe("Flutter-compatible client creation", () => {
  it("preserves both document workflows by default and optional fiscal data", () => {
    expect(clientCreatePayload("g", { name: " Client " })).toEqual({
      groupId: "g",
      name: "Client",
      isActive: true,
      documentTypes: ["invoice", "receipt"],
      contact: { email: "", phone: "" },
    });
    expect(
      clientCreatePayload("g", {
        name: "Client",
        invoices: "false",
        isActive: "false",
        customerType: "community",
        propertyType: "building",
        propertyRelationship: "administrator",
        "billing.taxId": " TAX ",
        "billing.email": "billing@example.com",
        pdfPrefix: " C.P. ",
      }),
    ).toMatchObject({
      isActive: false,
      documentTypes: ["receipt"],
      customerType: "community",
      propertyType: "building",
      propertyRelationship: "administrator",
      billing: {
        taxId: "TAX",
        email: "billing@example.com",
        documentType: "receipt",
      },
      pdfPrefix: "C.P.",
    });
  });
  it("rejects no document workflows, mismatched defaults and invalid emails", () => {
    for (const patch of [
      { name: " " },
      { invoices: "false", receipts: "false" },
      { invoices: "false", billingDocumentType: "invoice" },
      { email: "invalid" },
      { "billing.email": "invalid" },
      { customerType: "invalid" },
    ] as Record<string, string>[])
      expect(() =>
        clientCreatePayload("g", { name: "Client", ...patch }),
      ).toThrow();
  });
  it("validates coordinates and geofence bounds while preserving a zero latitude", () => {
    expect(
      clientLocationPayload({
        latitude: "0",
        longitude: "10",
        radiusMeters: "75",
        locationEnabled: "true",
      }),
    ).toMatchObject({
      latitude: 0,
      longitude: 10,
      radiusMeters: 75,
      isEnabled: true,
    });
    for (const patch of [
      { latitude: "" },
      { latitude: "91" },
      { longitude: "181" },
      { latitude: "0", longitude: "0" },
      { radiusMeters: "9" },
      { radiusMeters: "1001" },
    ] as Record<string, string>[])
      expect(() =>
        clientLocationPayload({
          latitude: "40",
          longitude: "-0.1",
          radiusMeters: "75",
          ...patch,
        }),
      ).toThrow();
  });
});
