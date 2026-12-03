import type { DocumentForm, EditorState } from "./document-contracts";

// Compare editable content, not rendering keys, server metadata or bookkeeping flags.
function stable(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(stable);
  if (value && typeof value === "object")
    return Object.fromEntries(
      Object.entries(value)
        .filter(([, v]) => v !== undefined)
        .sort(([a], [b]) => a.localeCompare(b))
        .map(([k, v]) => [k, stable(v)]),
    );
  return value;
}
const numeric = (value: string) =>
  /^\d+(\.\d+)?$/.test(value) ? String(Number(value)) : value;
export function documentSnapshot(form: DocumentForm): string {
  const {
    source: _source,
    linesDirty: _dirty,
    lines,
    pendingGroups,
    ...fields
  } = form;
  const items = (values: DocumentForm["lines"]) =>
    values.map(({ key: _key, numericDirty: _numeric, raw, ...line }) => ({
      ...line,
      ...Object.fromEntries(
        (["quantity", "price", "tax", "discount"] as const).map((key) => [
          key,
          numeric(line[key]),
        ]),
      ),
      raw,
    }));
  return JSON.stringify(
    stable({
      ...fields,
      currency: fields.currency || "",
      localDueDate: fields.localDueDate || "",
      internalNotes: fields.internalNotes || "",
      lines: items(lines),
      pendingGroups: items(pendingGroups || []),
    }),
  );
}
export function reconcileDocumentEditor(
  previous: EditorState | undefined,
  next: EditorState,
): EditorState {
  if (!next.form) return next;
  const snapshot = documentSnapshot(next.form);
  const baseline =
    next.lastSavedSnapshot ??
    (previous?.id === next.id ? previous?.lastSavedSnapshot : undefined) ??
    (!next.dirty ? snapshot : undefined);
  const dirty =
    next.invoiceJson !== undefined ||
    (baseline !== undefined ? snapshot !== baseline : !!next.dirty);
  return {
    ...next,
    ...(!dirty && next.id
      ? {
          form: {
            ...next.form,
            linesDirty: false,
            lines: next.form.lines.map((line) => ({
              ...line,
              numericDirty: false,
            })),
          },
        }
      : {}),
    lastSavedSnapshot: baseline,
    dirty,
    saved: !!next.id && !dirty && !next.uncertain && !next.error && !next.busy,
  };
}
