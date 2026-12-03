import { expect, it } from "vitest";
import { parseInvoiceActionHelp } from "../src/features/income/invoice-action-help-contracts";
it("reads the Flutter capability envelope and resolves localized descriptions, tips and examples", () => {
  const data = {
    invoiceEditor: {
      scope: { groupId: "g1" },
      blockTypes: [
        {
          id: "item",
          description: { es: "Concepto facturable", en: "Billable item" },
          tooltip: { en: "Set the price" },
          example: { es: "Jardín", en: "Garden" },
          recommended: true,
        },
      ],
    },
  };
  expect(
    parseInvoiceActionHelp(data, "g1", "es", "Ejemplo", "Recomendado").item,
  ).toBe("Concepto facturable\nSet the price\nEjemplo: Jardín\nRecomendado");
  expect(
    parseInvoiceActionHelp(data, "g1", "en", "Example", "Recommended").item,
  ).toContain("Billable item");
  expect(() =>
    parseInvoiceActionHelp(data, "g2", "en", "Example", "Recommended"),
  ).toThrow("scope mismatch");
});
it("supports legacy action help and rejects malformed wire text", () => {
  expect(
    parseInvoiceActionHelp(
      {
        actions: [
          {
            id: "note",
            description: "Details",
            whenToUse: "Payment terms",
            examples: ["30 days"],
          },
        ],
      },
      "g1",
      "en",
      "Example",
      "Recommended",
    ).note,
  ).toBe("Details\nPayment terms\nExample: 30 days");
  expect(() =>
    parseInvoiceActionHelp(
      { blockTypes: [{ id: "item", description: 123 }] },
      "g1",
      "en",
      "Example",
      "Recommended",
    ),
  ).toThrow();
});
