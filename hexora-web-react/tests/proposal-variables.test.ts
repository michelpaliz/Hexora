import { describe, expect, it } from "vitest";
import {
  parseVariables,
  variableChanges,
  variableSchema,
} from "../src/features/presupuestos/variable-contracts";
describe("quotation variables", () => {
  it("rejects a response for a different document", () => {
    expect(() =>
      parseVariables(
        {
          presupuestoId: "other",
          status: "draft",
          variables: [],
          unresolvedKeys: [],
        },
        "p1",
      ),
    ).toThrow();
  });
  it("sends only changed editable overrides and uses null to restore defaults", () => {
    const rows = [
      { key: "CLIENTE", label: "Client", value: "Old" },
      { key: "NOTA", label: "Note", value: "Custom" },
      { key: "FECHA", label: "Date", value: "Today" },
      { key: "TOTAL", label: "Total", isAutomatic: true, value: 100 },
      { key: "ZERO", label: "Zero", value: 0 },
    ].map((r) => variableSchema.parse(r));
    expect(
      variableChanges(rows, {
        CLIENTE: " New ",
        NOTA: "",
        FECHA: "Tomorrow",
        TOTAL: "50",
        ZERO: "0",
        FOREIGN: "no",
      }),
    ).toEqual({ CLIENTE: "New", NOTA: null });
  });
  it("enforces API limits without truncating values", () => {
    const row = variableSchema.parse({ key: "NOTA", label: "Note" });
    expect(() => variableChanges([row], { NOTA: "x".repeat(2001) })).toThrow();
  });
});
