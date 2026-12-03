import { describe, it, expect } from "vitest";
import { parsePresupuestos, pdfPath } from "../src/features/presupuestos/contracts";
const row = { _id: "quote/1", groupId: "business1", status: "draft", presupuestoNumber: null, totals: { total: "121.20" }, clientName: "Current", clientSnapshot: { name: "Historical" } };
describe("quotation wire contract", () => {
  it("preserves server amounts and historical client identity", () => {
    const [parsed] = parsePresupuestos([row], "business1");
    expect(parsed.clientName).toBe("Historical");
    expect(parsed.totals?.total).toBe("121.20");
    expect(parsed.currency).toBeUndefined();
    expect(pdfPath(parsed)).toBe("/presupuestos/quote%2F1/pdf/preview");
  });
  it("rejects malformed, missing-scope and cross-business data", () => {
    for (const bad of [{ ...row, groupId: "other" }, { ...row, groupId: undefined }, { ...row, totals: { total: "NaN" } }, { ...row, status: "sent" }])
      expect(() => parsePresupuestos([bad], "business1")).toThrow();
  });
  it("uses document PDFs and respects explicit kinds over legacy inference", () => {
    const parse = (patch: object) => parsePresupuestos({ items: [{ ...row, ...patch }] }, "business1")[0];
    expect(pdfPath(parse({ proposalTemplate: {} }))).toContain("template-pdf/preview");
    expect(pdfPath(parse({ presupuestoKind: "document", status: "issued" }))).toBe("/presupuestos/quote%2F1/template-pdf");
    expect(pdfPath(parse({ presupuestoKind: "structured", proposalTemplate: {} }))).toContain("/pdf/preview");
    expect(pdfPath(parse({ presupuestoKind: null, proposalTemplate: {} }))).toContain("/pdf/preview");
  });
});

it("classifies mixed historical records without changing identifiers", () => {
  const records = [
    {...row,_id:"proposal",presupuestoKind:"document"},
    {...row,_id:"legacy",proposalTemplate:{title:"Legacy"}},
    {...row,_id:"quote",presupuestoKind:"structured",proposalTemplate:{}},
    {...row,_id:"invalid",presupuestoKind:"invalid",proposalTemplate:{}},
    {...row,_id:"normalized",presupuestoKind:" DOCUMENT "},
  ];
  const parsed = parsePresupuestos(records,"business1");
  expect(parsed.filter(r=>r.kind === "document").map(r=>r.id)).toEqual(["proposal","legacy","normalized"]);
  expect(parsed.filter(r=>r.kind === "structured").map(r=>r.id)).toEqual(["quote","invalid"]);
});
