import { guidedMessageText } from "../src/features/ai/guided-message";
import { it, expect } from "vitest";
import {
  replySchema,
  resultSchema,
  tableRequest,
} from "../src/features/ai/contracts";
it("only permits audited read endpoints and overrides tenant/pagination", () => {
  expect(
    tableRequest({ endpoint: "https://evil.example", method: "POST" }, "b1", 1),
  ).toBeNull();
  expect(
    tableRequest({ endpoint: "/api/insights/chat/events/confirm" }, "b1", 1),
  ).toBeNull();
  const request = tableRequest(
    {
      endpoint: "/api/insights/chat/table/bank-movements",
      groupId: "other",
      pageSize: 500,
      kind: "income",
    },
    "b1",
    2,
    "2026-11-01",
    "2026-11-30",
  );
  expect(request?.body).toEqual({
    groupId: "b1",
    page: 2,
    pageSize: 10,
    kind: "income",
    filterDateFrom: "2026-11-01",
    filterDateTo: "2026-12-01",
  });
});
it("validates structured menus and preserves server summary without recalculation", () => {
  const table = {
    columns: [{ key: "amount", label: "Amount" }],
    rows: [{ amount: "10,00 €" }],
    summary: { label: "Total", amountFormatted: "98.260,24 €" },
  };
  expect(
    replySchema.parse({
      message: "Breakdown",
      table,
      menu: {
        title: "Options",
        options: [{ label: "View", action: "__menu__:income:breakdown" }],
      },
    }).table?.summary?.amountFormatted,
  ).toBe("98.260,24 €");
  expect(
    resultSchema.safeParse({
      table,
      pagination: { page: 1, totalPages: 14, totalRows: 133 },
    }).success,
  ).toBe(true);
  expect(
    replySchema.safeParse({ message: "Bad", table: { rows: [] } }).success,
  ).toBe(false);
});

it("removes only the complete duplicate menu while keeping explanations and unsupported choices", () => {
  const menu = {
    title: "Áreas",
    options: [
      { label: "Ingresos", action: "__menu__:income" },
      { label: "Gastos", action: "__menu__:expenses" },
    ],
  };
  expect(
    guidedMessageText(
      "Puedo ayudarte con estas áreas.\n\n1) Ingresos\n2) Gastos\n\nElige una opción.",
      menu,
    ),
  ).toBe("Puedo ayudarte con estas áreas.\n\n\nElige una opción.");
  expect(
    guidedMessageText("Choose an area.\n1. **Ingresos**\n2. Gastos", menu),
  ).toBe("Choose an area.");
  expect(guidedMessageText("1) Ingresos: 200 €\n2) Gastos: 100 €", menu)).toBe(
    "1) Ingresos: 200 €\n2) Gastos: 100 €",
  );
  expect(guidedMessageText("1) Ingresos", menu)).toBe("1) Ingresos");
  expect(guidedMessageText("1) Ingresos\n2) Gastos", null)).toBe(
    "1) Ingresos\n2) Gastos",
  );
  expect(
    guidedMessageText("1) Ingresos\n2) Gastos", {
      ...menu,
      options: menu.options.map((option) => ({
        ...option,
        action: "unsupported",
      })),
    }),
  ).toBe("1) Ingresos\n2) Gastos");
});
