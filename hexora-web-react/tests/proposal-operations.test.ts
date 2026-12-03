import { describe, it, expect } from "vitest";
import {
  duplicateProposalPayload,
  parseCreatedProposal,
} from "../src/features/presupuestos/template-contracts";
import {
  nextRowSelection,
  pruneRowSelection,
  emptyRowSelection,
} from "../src/components/row-selection";

describe("proposal duplication", () => {
  const response = {
    presupuestoId: "p1",
    groupId: "g1",
    status: "issued",
    clientId: "c1",
    content: {
      name: "Mantenimiento",
      title: "Propuesta",
      variables: { CLIENTE: " Acme ", PRECIO: "10" },
      variableFields: [{ key: "PRECIO", label: "Precio" }],
      sections: [{ key: "intro", body: "Hola" }],
      seasonConfiguration: { months: [1] },
      totals: { total: 10 },
      presupuestoNumber: "P-1",
      status: "issued",
    },
  };
  it("copies Flutter's content keys, suffixes the name and keeps the client", () => {
    const body = duplicateProposalPayload(response, "g1", "p1", "(copia)");
    expect(body).toMatchObject({
      groupId: "g1",
      clientName: "Acme",
      clientId: "c1",
      name: "Mantenimiento (copia)",
      title: "Propuesta",
      seasonConfiguration: { months: [1] },
      variableFields: [{ key: "PRECIO", label: "Precio" }],
    });
    expect(body).not.toHaveProperty("presupuestoNumber");
    expect(body).not.toHaveProperty("status");
  });
  it("rejects foreign or empty content", () => {
    expect(() =>
      duplicateProposalPayload(response, "g2", "p1", "(copy)"),
    ).toThrow();
    expect(() =>
      duplicateProposalPayload(response, "g1", "p2", "(copy)"),
    ).toThrow();
    expect(() =>
      duplicateProposalPayload({ ...response, content: {} }, "g1", "p1", "x"),
    ).toThrow();
  });
  it("validates the created draft scope", () => {
    expect(
      parseCreatedProposal({ presupuesto: { _id: "n1", groupId: "g1" } }, "g1"),
    ).toBe("n1");
    expect(parseCreatedProposal({ id: "n2", groupId: "g1" }, "g1")).toBe("n2");
    expect(() =>
      parseCreatedProposal({ id: "n3", groupId: "g2" }, "g1"),
    ).toThrow();
  });
});

describe("row selection", () => {
  const ids = ["a", "b", "c", "d"];
  it("supports single, toggle, range and additive range", () => {
    let s = nextRowSelection(emptyRowSelection, ids, "b", {
      additive: false,
      range: false,
    });
    expect(s).toEqual({ ids: ["b"], anchor: "b" });
    s = nextRowSelection(s, ids, "d", { additive: false, range: true });
    expect(s.ids).toEqual(["b", "c", "d"]);
    s = nextRowSelection(s, ids, "c", { additive: true, range: false });
    expect(s.ids).toEqual(["b", "d"]);
    s = nextRowSelection(s, ids, "a", { additive: true, range: true });
    expect(new Set(s.ids)).toEqual(new Set(["a", "b", "c", "d"]));
  });
  it("prunes hidden rows and keeps identity when unchanged", () => {
    const s = { ids: ["a", "b"], anchor: "b" };
    expect(pruneRowSelection(s, new Set(ids))).toBe(s);
    expect(pruneRowSelection(s, new Set(["a"]))).toEqual({
      ids: ["a"],
      anchor: null,
    });
  });
});
