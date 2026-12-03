import { describe, it, expect } from "vitest";
import {
  proposalContentSchema,
  proposalPayload,
  parseTemplates,
  parseDocumentContent,
  proposalVariables,
  advancePayload,
} from "../src/features/presupuestos/template-contracts";
describe("proposal template contracts", () => {
  it("preserves computed, seasonal, layout and table metadata without sending wire identity", () => {
    const content = proposalContentSchema.parse({
      id: "t1",
      groupId: "g1",
      pageLayout: { orientation: "landscape" },
      computedVariables: { TOTAL: { operation: "sum" } },
      variables: { SEASON: [{ months: [1, 2], value: 25 }] },
      sections: [
        {
          key: "prices",
          table: {
            columns: ["Price"],
            rows: [["2"]],
            computedColumns: [{ targetIndex: 0, readOnly: true }],
          },
        },
      ],
    });
    const payload = proposalPayload(content);
    expect(payload).not.toHaveProperty("id");
    expect(payload).not.toHaveProperty("groupId");
    expect(payload.computedVariables).toEqual(content.computedVariables);
    expect(payload.sections).toEqual(content.sections);
    expect(payload.variables).toEqual(content.variables);
    expect(payload.pageLayout).toEqual({ orientation: "landscape" });
  });
  it("rejects foreign templates and mismatched documents", () => {
    expect(() =>
      parseTemplates({ templates: [{ id: "t1", groupId: "g2" }] }, "g1"),
    ).toThrow();
    expect(() =>
      parseDocumentContent(
        { presupuestoId: "p2", groupId: "g1", status: "draft", content: {} },
        "g1",
        "p1",
      ),
    ).toThrow();
  });
  it("retains automatic field metadata and finds placeholders", () => {
    const result = parseDocumentContent(
      {
        presupuestoId: "p1",
        groupId: "g1",
        status: "issued",
        content: { title: "[CLIENTE]", variables: { OTHER: "x" } },
        variableFields: [
          {
            key: "TOTAL",
            label: "Total",
            isAutomatic: true,
            resolvedValue: 30,
          },
        ],
      },
      "g1",
      "p1",
    );
    expect(proposalVariables(result.content)).toEqual(
      expect.arrayContaining(["CLIENTE", "OTHER", "TOTAL"]),
    );
    expect(result.content.variableFields?.[0].isAutomatic).toBe(true);
  });
  it("validates advance amounts before submitting without calculating totals", () => {
    expect(advancePayload("20", "1000", "21")).toEqual({
      advanceConfig: { percent: 20, projectBaseAmount: 1000, taxRate: 21 },
    });
    for (const n of ["0", "101", "-1", "1e2", "NaN"])
      expect(() => advancePayload(n, "", "")).toThrow();
  });
});
