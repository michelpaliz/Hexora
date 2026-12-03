import { describe, expect, it } from "vitest";
import {
  invoiceSchema,
  parseTokens,
  permissionsSchema,
} from "../src/services/contracts";
import { summarize } from "../src/features/invoices/summary";
import { parseProviders, providerAddress } from "../src/features/providers/contracts";
const invoice = (values: Record<string, unknown> = {}) =>
  invoiceSchema.parse({
    _id: "i1",
    groupId: "b1",
    status: "issued",
    currency: "EUR",
    ...values,
  });
describe("wire contracts and financial display", () => {
  it("accepts the backend's unnumbered draft and nullable snapshot fields", () => {
    const item = invoice({
      status: "draft",
      invoiceNumber: null,
      issueDate: null,
      clientName: null,
      clientSnapshot: { billingName: "Client billing", name: null },
    });
    expect(item.invoiceNumber).toBe("");
    expect(item.clientName).toBe("Client billing");
  });
  it("preserves backend totals over legacy root values", () => {
    expect(
      invoice({
        total: 99,
        totals: { total: "12.30", subtotal: 10, taxTotal: 2.3 },
      }).total,
    ).toBe("12.30");
  });
  it("sums decimal values exactly and keeps currencies separate", () => {
    const result = summarize([
      invoice({ total: "0.1" }),
      invoice({ total: "0.2" }),
      invoice({ total: 5, currency: "USD" }),
    ]);
    expect(result.currencies.get("EUR")?.total.toString()).toBe("0.3");
    expect(result.currencies.get("USD")?.total.toString()).toBe("5");
    expect(result.incomplete).toBe(true);
  });
  it("does not invent currency or missing totals", () => {
    const item = invoice({ currency: null });
    expect(item.total).toBeNull();
    const result = summarize([item]);
    expect(result.currencies.size).toBe(0);
    expect(result.incomplete).toBe(true);
  });
  it("rejects missing permissions and handles flat/nested tokens", () => {
    expect(() =>
      permissionsSchema.parse({ currentUserRole: "owner" }),
    ).toThrow();
    expect(
      parseTokens({ tokens: { accessToken: "a", refreshToken: "b" } }),
    ).toEqual({ accessToken: "a", refreshToken: "b" });
    expect(parseTokens({ accessToken: "a" }, "b").refreshToken).toBe("b");
  });
  it("accepts legacy provider envelopes but rejects an explicit foreign business", () => {
    const providers = parseProviders(
      {
        providers: [
          {
            _id: "p1",
            name: "Garden Supplies",
            address: { street: "Calle Sol 1", city: "Madrid" },
          },
        ],
      },
      "b1",
    );
    expect(providerAddress(providers[0])).toBe("Calle Sol 1, Madrid");
    expect(() =>
      parseProviders([{ _id: "p2", groupId: "b2", name: "Foreign" }], "b1"),
    ).toThrow("Business scope mismatch");
  });
});
