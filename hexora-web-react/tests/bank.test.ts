import { describe, it, expect } from "vitest";
import {
  bankParams,
  canUseBank,
  initialBankFilters,
  parseBankEntries,
  parseBankImports,
} from "../src/features/bank/contracts";
describe("banking contracts", () => {
  it("fails closed and preserves founding business exception only for administrators", () => {
    expect(canUseBank("b1", { premiumBanking: true }, "owner")).toBe(true);
    expect(canUseBank("b1", undefined, "owner")).toBe(false);
    expect(canUseBank("b1", { premiumBanking: true }, "member")).toBe(false);
    expect(canUseBank("68e6c804d0cc32b5bafc02be", undefined, "co-admin")).toBe(
      true,
    );
  });
  it("uses inclusive end dates and server filters", () => {
    const params = bankParams("b1", {
      ...initialBankFilters(),
      to: "2026-12-31",
      search: " Rent ",
      type: "expense",
    });
    expect(params.get("date_to")).toBe("2027-01-01");
    expect(params.get("descriptionSearch")).toBe("Rent");
    expect(params.get("groupId")).toBe("b1");
  });
  it("rejects cross-business entries and invalid pagination", () => {
    const value = {
      items: [{ _id: "e1", groupId: "b1", amount: 10 }],
      page: 1,
      size: 50,
      total: 1,
      totalPages: 1,
    };
    expect(parseBankEntries(value, "b1", 1).items[0].amount).toBe(10);
    expect(() => parseBankEntries(value, "b2", 1)).toThrow();
    expect(() => parseBankEntries(value, "b1", 2)).toThrow();
    expect(() =>
      parseBankImports(
        { count: 1, batches: [{ _id: "i1", groupId: "b2", entryCount: 1 }] },
        "b1",
      ),
    ).toThrow();
  });
});

import {
  linkedIds,
  parseBankChats,
  parseLinkInvoices,
  maskBankAccounts,
} from "../src/features/bank/contracts";
it("preserves linked document ids and separates income from expenses", () => {
  const row = {
    _id: "e",
    groupId: "b",
    amount: 10,
    invoiceId: "i",
    invoiceIds: ["i", "j"],
    expenseDocumentId: "x",
  };
  expect(linkedIds(row)).toEqual(["i", "j"]);
  expect(linkedIds({ ...row, amount: -10 })).toEqual(["x"]);
});
it("requires global and per-conversation financial sharing capabilities", () => {
  const conversations = [
    { id: "a", title: "Admins", type: "team", canShareBankTransaction: true },
    {
      id: "b",
      title: "General",
      type: "general",
      canShareBankTransaction: true,
    },
    { id: "c", title: "Team", type: "team" },
  ];
  expect(parseBankChats({ conversations })).toEqual([]);
  expect(
    parseBankChats({
      capabilities: { canShareBankTransactions: true },
      conversations,
    }).map((c) => c.id),
  ).toEqual(["a"]);
});
it("validates invoice search business scope and masks account numbers", () => {
  expect(() =>
    parseLinkInvoices(
      { ok: true, query: { groupId: "other" }, invoices: [] },
      "b",
    ),
  ).toThrow();
  expect(
    maskBankAccounts("Transfer ES91 2100 0418 4502 0005 1332"),
  ).not.toContain("2100");
});
