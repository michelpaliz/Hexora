import { expect, it } from "vitest";
import {
  clientDocuments,
  parseClientContracts,
} from "@/features/invoices/client-invoice-contracts";
it("matches client IDs rather than shared names and rejects cross-business documents", () => {
  const doc = {
    _id: "i1",
    groupId: "g1",
    clientId: "c1",
    clientName: "Same name",
    status: "issued",
  };
  expect(
    clientDocuments([doc, { ...doc, _id: "i2", clientId: "c2" }], "g1", "c1"),
  ).toHaveLength(1);
  expect(() =>
    clientDocuments([{ ...doc, groupId: "g2" }], "g1", "c1"),
  ).toThrow();
});
it("validates contract ownership for lists and individual mutation responses", () => {
  const record = {
    id: "k1",
    groupId: "g1",
    clientId: "c1",
    fileName: "agreement.pdf",
  };
  expect(parseClientContracts({ contracts: [record] }, "g1", "c1")[0].id).toBe(
    "k1",
  );
  expect(() => parseClientContracts([record], "g1", "c2")).toThrow();
  expect(() => parseClientContracts([record], "g2", "c1")).toThrow();
});
