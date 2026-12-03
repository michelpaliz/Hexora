import { describe, it, expect } from "vitest";
import { filterTable, type FilterColumn } from "../src/lib/column-filters";
const rows = [
  { name: "Árbol", amount: 0, date: "2026-01-02" },
  { name: "Beta", amount: 20, date: "2026-02-01" },
  { name: "", amount: null, date: null },
];
const columns: FilterColumn<(typeof rows)[number]>[] = [
  { id: "name", label: "Name", value: (r) => r.name },
  { id: "amount", label: "Amount", type: "number", value: (r) => r.amount },
  { id: "date", label: "Date", type: "date", value: (r) => r.date },
];
describe("shared column filters", () => {
  it("combines columns, matches accents and preserves zero", () => {
    expect(
      filterTable(rows, columns, {
        filters: { name: { text: "arbol" }, amount: { min: "0", max: "0" } },
      }),
    ).toEqual([rows[0]]);
  });
  it("distinguishes all, no selection and blanks", () => {
    expect(
      filterTable(rows, columns, { filters: { name: { values: [] } } }),
    ).toEqual([]);
    expect(
      filterTable(rows, columns, { filters: { name: { values: [""] } } }),
    ).toEqual([rows[2]]);
    expect(filterTable(rows, columns, { filters: {} })).toEqual(rows);
  });
  it("uses inclusive dates and numeric sorting with missing values last", () => {
    expect(
      filterTable(rows, columns, {
        filters: { date: { min: "2026-01-02", max: "2026-01-31" } },
      }),
    ).toEqual([rows[0]]);
    expect(
      filterTable(rows, columns, {
        filters: {},
        sort: { id: "amount", desc: true },
      }),
    ).toEqual([rows[1], rows[0], rows[2]]);
    expect(rows[0].name).toBe("Árbol");
  });
});
