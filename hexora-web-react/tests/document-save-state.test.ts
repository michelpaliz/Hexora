import { describe, it, expect } from "vitest";
import { newForm } from "../src/features/income/document-contracts";
import {
  documentSnapshot,
  reconcileDocumentEditor,
} from "../src/features/income/document-save-state";
describe("document session snapshot", () => {
  it("ignores UI flags, numeric formatting, key order and step navigation but restores dirty edits", () => {
    const form = newForm("invoice");
    form.lines[0].description = "Repair";
    const saved = reconcileDocumentEditor(undefined, { id: "d1", form });
    const navigation = reconcileDocumentEditor(saved, {
      ...saved,
      wizardStep: 3,
      lineMode: "json",
    });
    expect(navigation.dirty).toBe(false);
    const changed = reconcileDocumentEditor(saved, {
      ...saved,
      form: { ...form, notes: "Changed" },
      dirty: true,
      saved: false,
    });
    expect(changed.id).toBe("d1");
    expect(changed.dirty).toBe(true);
    const restored = reconcileDocumentEditor(changed, {
      ...changed,
      form: {
        ...form,
        linesDirty: true,
        lines: form.lines.map((l) => ({
          ...l,
          key: "render-only",
          numericDirty: false,
          price: "0.00",
        })),
      },
    });
    expect(restored.dirty).toBe(false);
    expect(restored.saved).toBe(true);
  });
  it("detects block metadata and preserves the baseline across JSON edits and failed saves", () => {
    const form = newForm("invoice");
    const state = reconcileDocumentEditor(undefined, { id: "d1", form });
    const changed = {
      ...state,
      form: {
        ...form,
        lines: form.lines.map((l) => ({
          ...l,
          raw: { ...l.raw, conceptItems: ["New concept"] },
        })),
      },
    };
    expect(reconcileDocumentEditor(state, changed).dirty).toBe(true);
    expect(
      reconcileDocumentEditor(state, { ...state, invoiceJson: "[]" }).dirty,
    ).toBe(true);
    const failed = reconcileDocumentEditor(state, {
      ...changed,
      error: "Failure",
    });
    expect(failed.lastSavedSnapshot).toBe(documentSnapshot(form));
    expect(failed.saved).toBe(false);
    expect(
      reconcileDocumentEditor(failed, {
        ...failed,
        invoiceJson: undefined,
        form,
        error: undefined,
      }).dirty,
    ).toBe(false);
  });
});
