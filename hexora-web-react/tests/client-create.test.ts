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

describe("compact client form helpers", () => {
  it("maps the three document modes onto the existing capability flags", async () => {
    const { documentMode, documentModeValues } = await import(
      "../src/features/clients/create-contracts"
    );
    expect(documentMode({})).toBe("both");
    expect(documentMode({ invoices: "false" })).toBe("receipts");
    expect(documentMode({ receipts: "false" })).toBe("invoices");
    expect(documentMode({ invoices: "false", receipts: "false" })).toBeNull();
    expect(documentModeValues("receipts")).toEqual({
      invoices: "false",
      receipts: "true",
      billingDocumentType: "receipt",
    });
    expect(documentModeValues("invoices", "receipt")).toMatchObject({
      billingDocumentType: "invoice",
    });
    // Switching back to both keeps a previously chosen default.
    expect(documentModeValues("both", "receipt")).toEqual({
      invoices: "true",
      receipts: "true",
      billingDocumentType: "receipt",
    });
  });
  it("switching modes never removes billing data from the payload", async () => {
    const { documentModeValues } = await import(
      "../src/features/clients/create-contracts"
    );
    const values = {
      name: "Client",
      "billing.taxId": "B123",
      "billing.addressStreet": "Main 1",
      ...documentModeValues("receipts"),
    };
    expect(clientCreatePayload("g", values)).toMatchObject({
      documentTypes: ["receipt"],
      billing: { taxId: "B123", addressStreet: "Main 1", documentType: "receipt" },
    });
  });
  it("reports field errors in form order with their sections", async () => {
    const { clientCreateErrors } = await import(
      "../src/features/clients/create-contracts"
    );
    expect(clientCreateErrors({ name: "Client" })).toEqual([]);
    expect(
      clientCreateErrors({
        name: " ",
        email: "bad",
        "billing.email": "also-bad",
        customerType: "invalid",
      }).map((e) => [e.field, e.section, e.advanced ?? false]),
    ).toEqual([
      ["name", "general", false],
      ["email", "general", false],
      ["billing.email", "billing", true],
      ["customerType", "classification", false],
    ]);
    expect(
      clientCreateErrors({ name: "C", invoices: "false", receipts: "false" })[0]
        .field,
    ).toBe("documents");
    expect(
      clientCreateErrors({
        name: "C",
        invoices: "false",
        billingDocumentType: "invoice",
      })[0].field,
    ).toBe("billingDocumentType");
    // Every case the payload rejects is also reported field by field.
    for (const patch of [
      { name: " " },
      { invoices: "false", receipts: "false" },
      { invoices: "false", billingDocumentType: "invoice" },
      { email: "invalid" },
      { "billing.email": "invalid" },
      { customerType: "invalid" },
    ] as Record<string, string>[])
      expect(clientCreateErrors({ name: "Client", ...patch }).length).toBe(1);
  });
  it("copies general contact only into empty billing fields", async () => {
    const { copyContactToBilling } = await import(
      "../src/features/clients/create-contracts"
    );
    expect(
      copyContactToBilling({
        name: " Las Alondras ",
        email: "a@b.co",
        phone: "600",
        "billing.legalName": "Alondras S.L.",
      }),
    ).toEqual({ "billing.email": "a@b.co", "billing.phone": "600" });
  });
});
