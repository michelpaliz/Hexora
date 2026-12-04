import { z } from "zod";

export type DocumentKind = "invoice" | "receipt" | "quotation";
export const documentRoutes = {
  invoice: { api: "/invoices", editor: "createInvoice", list: "invoices" },
  receipt: { api: "/receipts", editor: "createReceipt", list: "receipts" },
  quotation: {
    api: "/presupuestos",
    editor: "createQuotation",
    list: "presupuestos",
  },
} as const;
const record = z.record(z.string(), z.unknown());
const identity = z.union([
  z.string(),
  z.object({ _id: z.string() }).transform((v) => v._id),
]);
const money = z.union([
  z.number().finite(),
  z.string().regex(/^-?\d+(\.\d+)?$/),
]);
const schema = z
  .looseObject({
    _id: z.string().optional(),
    id: z.string().optional(),
    groupId: identity,
    clientId: identity.nullish(),
    clientName: z.string().nullish(),
    clientSnapshot: z
      .looseObject({
        name: z.string().nullish(),
        legalName: z.string().nullish(),
        billingName: z.string().nullish(),
      })
      .nullish(),
    status: z.enum(["draft", "issued", "void"]),
    issueDate: z.string().nullish(),
    // Optional list presentation fields (receipt register). An unexpected
    // value hides only that cell; it never rejects the whole document.
    registeredAt: z.string().nullish().catch(null),
    createdAt: z.string().nullish().catch(null),
    deliveryStatus: z.string().nullish().catch(null),
    sentAt: z.string().nullish().catch(null),
    deliveryChannel: z.string().nullish().catch(null),
    deliveryError: z.string().nullish().catch(null),
    issuerSnapshot: z
      .looseObject({
        currency: z
          .string()
          .regex(/^[A-Z]{3}$/)
          .nullish()
          .catch(null),
      })
      .nullish()
      .catch(null),
    notes: z.string().nullish(),
    internalNotes: z.string().nullish(),
    currency: z
      .string()
      .regex(/^[A-Z]{3}$/)
      .nullish(),
    invoiceNumber: z.string().nullish(),
    receiptNumber: z.string().nullish(),
    presupuestoNumber: z.string().nullish(),
    blocks: z.array(record).optional(),
    lines: z.array(record).optional(),
    subtotal: money.nullish().catch(null),
    total: money.nullish(),
    totals: z
      .object({
        subtotal: money.nullish(),
        taxTotal: money.nullish(),
        total: money.nullish(),
      })
      .nullish(),
  })
  .refine((v) => !!(v._id || v.id));
export type DocumentRecord = z.infer<typeof schema>;
export function parseDocument(
  data: unknown,
  groupId: string,
  id?: string,
): DocumentRecord {
  const parsed = schema.parse(data);
  if (parsed.groupId !== groupId || (id && documentId(parsed) !== id))
    throw new Error("Document scope mismatch");
  return parsed;
}
export const documentId = (v: DocumentRecord) => v._id || v.id!;
export const documentNumber = (v: DocumentRecord) =>
  v.invoiceNumber || v.receiptNumber || v.presupuestoNumber || "";
export const documentClient = (v: DocumentRecord) =>
  v.clientSnapshot?.billingName ||
  v.clientSnapshot?.name ||
  v.clientSnapshot?.legalName ||
  v.clientName ||
  v.clientId ||
  "—";

export type EditorLine = {
  key: string;
  raw: Record<string, unknown>;
  description: string;
  quantity: string;
  unit: string;
  unitLabel: string;
  price: string;
  tax: string;
  discount: string;
  numericDirty: boolean;
};
export type DocumentForm = {
  clientId: string;
  issueDate: string;
  currency?: string;
  localDueDate?: string;
  notes: string;
  internalNotes?: string;
  reason: string;
  clientSnapshot?: Record<string, unknown>;
  issuerSnapshot?: Record<string, unknown>;
  lines: EditorLine[];
  linesDirty?: boolean;
  groupingMode?: string;
  pendingGroups?: EditorLine[];
  source?: DocumentRecord;
};
export type EditorState = {
  lastSavedSnapshot?: string;
  lastSavedAt?: string;
  lineMode?: "manual" | "ai" | "json";
  invoiceJson?: string;
  invoiceJsonError?: string;
  invoiceChat?: {
    file?: File;
    input: string;
    messages: { role: "user" | "assistant"; content: string }[];
    proposal?: { lines: EditorLine[]; notes: string; baseline: string };
    error?: string;
    errorDetail?: string;
    applied?: boolean;
  };
  receiptReview?: boolean;
  wizardStep?: 0 | 1 | 2 | 3;
  id?: string;
  form?: DocumentForm;
  dirty?: boolean;
  busy?: boolean;
  uncertain?: boolean;
  error?: string;
  saved?: boolean;
};
export function newLine(kind: DocumentKind): EditorLine {
  const key = crypto.randomUUID();
  return {
    key,
    raw: kind === "receipt" ? {} : { type: "item", blockId: key },
    description: "",
    quantity: "1",
    unit: "unit",
    unitLabel: "",
    price: "0",
    tax: kind === "receipt" ? "0" : "21",
    discount: "0",
    numericDirty: true,
  };
}
export function newForm(kind: DocumentKind): DocumentForm {
  // Date inputs use the user's local calendar day, not the UTC day.
  const now = new Date();
  const today = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
  return {
    ...(kind !== "receipt" ? { currency: "EUR", localDueDate: "" } : {}),
    clientId: "",
    issueDate: kind !== "receipt" ? today : "",
    notes: "",
    reason: "",
    lines: [newLine(kind)],
    ...(kind === "invoice" ? { groupingMode: "explicit" } : {}),
  };
}
export function supportedDocument(doc: DocumentRecord, kind: DocumentKind) {
  if (!["draft", "issued"].includes(doc.status)) return false;
  const validNumbers = (line: Record<string, unknown>, receipt: boolean) => {
    try {
      number(String(receipt ? line.quantity : (line.qty ?? line.quantity)));
      number(String(line.unitPrice));
      if (!receipt) {
        number(String(line.taxRate ?? 0), 100);
        number(String(line.discountRate ?? line.discountPercent ?? 0), 100);
      }
      return true;
    } catch {
      return false;
    }
  };
  if (kind === "receipt")
    return (doc.lines ?? []).every(
      (l) => typeof l.description === "string" && validNumbers(l, true),
    );
  if (
    doc.presupuestoKind === "document" ||
    doc.proposalTemplate ||
    (doc.invoiceType && doc.invoiceType !== "standard")
  )
    return false;
  if (!doc.blocks?.length && doc.lines?.length && kind !== "invoice") return false;

  if (
    doc.lines?.some((l) => l.evidenceUrl || l.evidenceBlobName || l.attachments)
  )
    return false;
  if (kind === "invoice" && !doc.blocks?.length && doc.lines?.length)
    return (doc.grouping as {mode?: string} | undefined)?.mode !== "explicit" && doc.lines.every(l => typeof l.description === "string" && validNumbers(l, false));
  if (
    kind !== "invoice" &&
    (doc.grouping as { mode?: string } | undefined)?.mode === "explicit"
  )
    return false;
  if (
    kind === "invoice" &&
    !validInvoiceGroups(
      doc.blocks ?? [],
      (doc.grouping as { mode?: string } | undefined)?.mode,
    )
  )
    return false;
  return (doc.blocks ?? []).every(
    (b) =>
      [
        "item",
        "date",
        "section",
        "subsection",
        "note",
        "divider",
        "worker",
        "checklist",
      ].includes(String(b.type)) &&
      (b.type !== "item" || validNumbers(b, false)) &&
      (b.type !== "checklist" ||
        (Array.isArray(b.items) &&
          b.items.every(
            (item) =>
              item &&
              typeof item === "object" &&
              typeof item.text === "string" &&
              (item.checked === undefined || typeof item.checked === "boolean"),
          ))) &&
      (b.conceptTitle == null || typeof b.conceptTitle === "string") &&
      (b.conceptItems == null ||
        (Array.isArray(b.conceptItems) &&
          b.conceptItems.every((item) => typeof item === "string"))),
  );
}
/** Match Flutter's historical line fallback; keep source intact until an explicit edit. */
function editorLines(doc: DocumentRecord, kind: DocumentKind): Record<string, unknown>[] {
  if (kind === "receipt") return doc.lines ?? [];
  if (kind !== "invoice" || doc.blocks?.length) return doc.blocks ?? [];
  return [...(doc.lines ?? [])]
    .sort((a, b) => Number(a.position || 0) - Number(b.position || 0))
    .map(line => ({
      ...line,
      type: "item",
      qty: line.qty ?? line.quantity,
      blockId: line.blockId ?? line._id ?? line.id,
    }));
}
export function formFromDocument(
  doc: DocumentRecord,
  kind: DocumentKind,
): DocumentForm {
  if (!supportedDocument(doc, kind))
    throw new Error("Unsupported document structure");
  return {
    source: doc,
    groupingMode: (doc.grouping as { mode?: string } | undefined)?.mode,
    ...(kind !== "receipt" && doc.currency ? { currency: doc.currency } : {}),
    clientId: doc.clientId || "",
    issueDate: doc.issueDate?.slice(0, 10) || "",
    notes: doc.notes || "",
    internalNotes: doc.internalNotes || "",
    reason: "",
    ...(kind === "invoice" && doc.status === "issued" ? {
      clientSnapshot: { ...doc.clientSnapshot },
      issuerSnapshot: { ...doc.issuerSnapshot },
    } : {}),
    lines: editorLines(doc, kind).map(
      (raw) => ({
        key:
          typeof raw.blockId === "string" ? raw.blockId : crypto.randomUUID(),
        raw,
        description: String(raw.description ?? ""),
        quantity: String(
          kind === "receipt"
            ? (raw.quantity ?? 0)
            : (raw.qty ?? raw.quantity ?? 0),
        ),
        unit: String(raw.unit ?? "unit"),
        unitLabel: String(raw.unitLabel ?? ""),
        price: String(raw.unitPrice ?? 0),
        tax: String(raw.taxRate ?? 0),
        discount: String(raw.discountRate ?? raw.discountPercent ?? 0),
        numericDirty: false,
      }),
    ),
  };
}
export function editableLine(line: EditorLine, kind: DocumentKind) {
  return kind === "receipt" || line.raw.type === "item";
}
function number(text: string, max = 1e12) {
  if (!/^\d+(\.\d+)?$/.test(text)) throw new Error("Invalid number");
  const n = Number(text);
  if (!Number.isFinite(n) || n < 0 || n > max)
    throw new Error("Invalid number");
  return n;
}
/** Send inputs only; backend remains authoritative for money, numbering and snapshots. */
export function documentPayload(
  form: DocumentForm,
  kind: DocumentKind,
  groupId: string,
  allowEmptyDraft = false,
): Record<string, unknown> {
  if (
    kind !== "receipt" &&
    form.currency !== undefined &&
    !/^[A-Z]{3}$/.test(form.currency)
  )
    throw new Error("Invalid currency");
  if (
    kind !== "receipt" &&
    form.localDueDate &&
    (!validDate(form.localDueDate) ||
      !validDate(form.issueDate) ||
      form.localDueDate < form.issueDate)
  )
    throw new Error("Invalid due date");
  if (!form.source && !form.clientId) throw new Error("Client required");
  if (kind === "invoice" && form.source?.status === "issued" && form.clientId !== form.source.clientId && !form.clientId.trim()) throw new Error("Client required");
  if (
    form.source?.status === "issued" &&
    (!form.reason.trim() || form.reason.length > 1000)
  )
    throw new Error("Reason required");
  if (
    form.issueDate &&
    (!/^\d{4}-\d{2}-\d{2}$/.test(form.issueDate) ||
      Number.isNaN(Date.parse(form.issueDate)))
  )
    throw new Error("Invalid date");
  if (
    form.issueDate &&
    new Date(form.issueDate).toISOString().slice(0, 10) !== form.issueDate
  )
    throw new Error("Invalid date");
  if (
    kind === "invoice" &&
    form.groupingMode !== "explicit" &&
    form.lines.some(
      (l) => l.raw.groupKind != null || l.raw.parentGroupId != null,
    )
  )
    throw new Error("Explicit mode required");
  if (kind === "invoice") {
    const ids = form.lines.map((l) => l.raw.blockId ?? l.key);
    if (
      ids.some((id) => typeof id !== "string" || !id) ||
      new Set(ids).size !== ids.length
    )
      throw new Error("Unique block identities required");
  }
  const sourceMode = (form.source?.grouping as { mode?: string } | undefined)
    ?.mode;
  if (
    kind === "invoice" &&
    form.source &&
    (sourceMode === "explicit") !== (form.groupingMode === "explicit")
  )
    throw new Error("Historical structure cannot be converted");
  if (
    kind === "invoice" &&
    !validInvoiceGroups(
      form.lines.map((line) => ({
        ...line.raw,
        blockId: line.raw.blockId ?? line.key,
      })),
      form.groupingMode,
    )
  )
    throw new Error("Invalid invoice groups");
  const lines = form.lines.map((line) => {
    if (
      kind !== "receipt" &&
      line.raw.type === "checklist" &&
      (!Array.isArray(line.raw.items) ||
        !line.raw.items.length ||
        line.raw.items.some(
          (item) => !item || typeof item.text !== "string" || !item.text.trim(),
        ))
    )
      throw new Error("Checklist tasks required");
    if (!editableLine(line, kind)) {
      if (line.raw.type === "note" && !String(line.raw.text || "").trim())
        throw new Error("Note text required");
      return kind === "invoice"
        ? { ...line.raw, blockId: line.raw.blockId ?? line.key }
        : line.raw;
    }
    if (
      !line.description.trim() &&
      !(
        kind !== "receipt" &&
        Array.isArray(line.raw.conceptItems) &&
        line.raw.conceptItems.some(
          (value) => typeof value === "string" && value.trim(),
        )
      )
    )
      throw new Error("Description required");
    if (
      kind !== "receipt" &&
      line.raw.serviceDate &&
      !validDate(String(line.raw.serviceDate))
    )
      throw new Error("Invalid service date");
    if (
      kind === "receipt" &&
      (line.unit.length > 40 || line.unitLabel.length > 60)
    )
      throw new Error("Unit too long");
    const raw: Record<string, unknown> = {
      ...line.raw,
      ...(kind === "invoice" ? { blockId: line.raw.blockId ?? line.key } : {}),
    };
    if (kind === "receipt")
      raw.unitLabel =
        line.unit === "other" ? line.unitLabel.trim() || null : null;
    number(line.quantity);
    number(line.price);
    number(line.tax, 100);
    number(line.discount, 100);
    if (!line.numericDirty)
      return { ...raw, description: line.description.trim(), unit: line.unit };
    if (line.numericDirty)
      for (const key of [
        "lineSubtotal",
        "lineTax",
        "lineTotal",
        "total",
        "lineGrossSubtotal",
        "lineDiscountAmount",
        "formatted",
      ])
        delete raw[key];
    return {
      ...raw,
      description: line.description.trim(),
      unit: line.unit,
      ...(kind === "receipt"
        ? { quantity: number(line.quantity), unitPrice: number(line.price) }
        : {
            qty: number(line.quantity),
            quantity: number(line.quantity),
            unitPrice: number(line.price),
            taxRate: number(line.tax, 100),
            discountRate: number(line.discount, 100),
            discountPercent: number(line.discount, 100),
          }),
    };
  });
  if (
    !(
      (allowEmptyDraft && !form.source && form.lines.length === 0) ||
      (kind === "invoice" &&
        form.groupingMode === "explicit" &&
        form.source?.status !== "issued" &&
        (form.lines.some((l) => l.raw.groupKind) ||
          (!!form.source && form.lines.length === 0))) ||
      (kind === "invoice" &&
        form.source &&
        form.lines.some((l) => l.raw.type === "worker"))
    ) &&
    !form.lines.some(
      (l) =>
        editableLine(l, kind) &&
        (kind !== "invoice" || l.raw.isBillable !== false) &&
        number(l.quantity) > 0,
    )
  )
    throw new Error("Line required");
  return {
    ...(!form.source
      ? { groupId, status: "draft", clientId: form.clientId }
      : {}),
    ...(!form.source ||
    form.issueDate !== (form.source.issueDate?.slice(0, 10) || "")
      ? { issueDate: form.issueDate || null }
      : {}),
    notes: form.notes,
    ...(kind === "invoice" && form.source?.status !== "issued" && form.internalNotes !== undefined ? { internalNotes: form.internalNotes } : {}),
    ...(kind === "invoice" && form.groupingMode
      ? {
          grouping: {
            ...((form.source?.grouping as object) || {}),
            mode: form.groupingMode,
          },
        }
      : {}),
    ...(kind !== "receipt" &&
    form.currency !== undefined &&
    (!form.source || form.currency !== form.source.currency)
      ? { currency: form.currency }
      : {}),
    ...(form.source?.status === "issued" ? { reason: form.reason.trim() } : {}),
    ...(kind === "invoice" && form.source?.status === "issued" ? {
      ...(form.clientId !== form.source.clientId ? { clientId: form.clientId } : {}),
      ...(form.clientId === form.source.clientId && form.clientSnapshot && JSON.stringify(form.clientSnapshot) !== JSON.stringify(form.source.clientSnapshot ?? {}) ? { clientSnapshot: form.clientSnapshot } : {}),
      ...(form.issuerSnapshot && JSON.stringify(form.issuerSnapshot) !== JSON.stringify(form.source.issuerSnapshot ?? {}) ? { issuerSnapshot: form.issuerSnapshot } : {}),
    } : {}),
    ...(!form.source || form.linesDirty
      ? { [kind === "receipt" ? "lines" : "blocks"]: lines }
      : {}),
  };
}
/** Reconcile invoice PATCH fields against the version the user actually edited.
 * This is a preflight check, not an atomic server-side compare-and-swap.
 * Financial/structural inputs are one dependency group: never merge line edits
 * across changed discounts, currency, grouping or server line calculations.
 */
export function reconcileInvoicePayload(
  source: DocumentRecord,
  fresh: DocumentRecord,
  payload: Record<string, unknown>,
): Record<string, unknown> | null {
  const canonical = (value: unknown): string => JSON.stringify(value, (_key, item) =>
    item && typeof item === "object" && !Array.isArray(item)
      ? Object.fromEntries(Object.entries(item).sort(([a], [b]) => a.localeCompare(b)))
      : item,
  );
  const same = (a: unknown, b: unknown) => canonical(a) === canonical(b);
  if (
    documentId(source) !== documentId(fresh) || source.groupId !== fresh.groupId ||
    source.status !== fresh.status || source.clientId !== fresh.clientId ||
    !supportedDocument(fresh, "invoice")
  ) return null;
  const patch = { ...payload };
  const value = (doc: DocumentRecord, field: string) => {
    if (field === "notes" || field === "internalNotes") return doc[field] || "";
    if (field === "issueDate") return doc.issueDate?.slice(0, 10) || null;
    return doc[field];
  };
  for (const field of Object.keys(patch)) {
    if (field === "reason") continue;
    const before = value(source, field), latest = value(fresh, field);
    // Untouched fields must not overwrite remote changes (including null/empty notes).
    if (same(patch[field], before) || same(patch[field], latest)) {
      delete patch[field];
    } else if (!same(before, latest)) return null;
  }
  if (["blocks", "currency", "grouping"].some(field => field in patch)) {
    for (const field of ["blocks", "lines", "currency", "grouping", "discountAmount", "discountPercent", "totals"]) {
      if (!same(source[field], fresh[field])) return null;
    }
  }
  return patch;
}
export function documentRevision(doc: DocumentRecord) {
  // Preflight conflict detection; the existing API has no atomic If-Match contract.
  return JSON.stringify([
    doc.updatedAt,
    doc.currentVersion,
    doc.status,
    doc.clientId,
    doc.clientSnapshot,
    doc.issuerSnapshot,
    doc.issueDate,
    doc.currency,
    doc.notes,
    doc.internalNotes,
    doc.grouping,
    doc.blocks,
    doc.lines,
  ]);
}
/** Reads may persist normalized totals and advance updatedAt without an edit.
 * Issuance compares reviewed business content, including money, not that timestamp.
 * Object key ordering is not a document change; line ordering remains significant.
 */
export function invoiceIssuanceRevision(doc: DocumentRecord) {
  const fields = [
    "currentVersion", "status", "clientId", "clientName", "clientSnapshot",
    "issuerSnapshot", "issueDate", "dueDate", "currency", "notes", "internalNotes",
    "grouping", "blocks", "lines", "totals", "subtotal", "taxTotal", "total",
    "discountAmount", "discountPercent", "invoiceNumber", "invoiceType",
    "documentLanguage", "appearance", "documentAppearance", "paymentTerms",
    "paymentMethod", "paymentStatus", "paidAmount", "finalSettlement", "advanceInvoiceId",
  ];
  return JSON.stringify({ id: documentId(doc), groupId: doc.groupId,
    ...Object.fromEntries(fields.map(field => [field, doc[field]])),
  }, (_key, value) => value && typeof value === "object" && !Array.isArray(value)
    ? Object.fromEntries(Object.entries(value).sort(([a], [b]) => a.localeCompare(b)))
    : value);
}
export function validDate(value: string) {
  return (
    /^\d{4}-\d{2}-\d{2}$/.test(value) &&
    !Number.isNaN(Date.parse(value)) &&
    new Date(value).toISOString().slice(0, 10) === value
  );
}
export function validInvoiceTerms(form: DocumentForm) {
  return (
    validDate(form.issueDate) &&
    /^[A-Z]{3}$/.test(form.currency || "EUR") &&
    (!form.localDueDate ||
      (validDate(form.localDueDate) && form.localDueDate >= form.issueDate))
  );
}
export function savePath(kind: DocumentKind, state: EditorState) {
  const base = documentRoutes[kind].api;
  return !state.id
    ? base
    : `${base}/${encodeURIComponent(state.id)}${kind === "receipt" ? "" : state.form?.source?.status === "issued" ? "/issued" : "/draft"}`;
}

/** Explicit groups have stable identities, no nesting and no orphan members. */
export function validInvoiceGroups(
  blocks: Record<string, unknown>[],
  mode?: string,
) {
  const metadata = blocks.some(
    (b) => b.groupKind != null || b.parentGroupId != null,
  );
  // Legacy modes retain their historical structural blocks, without conversion.
  if (mode && !["none", "date", "unit", "custom", "explicit"].includes(mode))
    return false;
  if (mode && mode !== "explicit" && metadata) return false;
  if (mode !== "explicit" && !metadata) return true;
  const ids = new Set<string>();
  const identity = (value: unknown): value is string =>
    typeof value === "string" && /^[a-zA-Z0-9_-]{1,100}$/.test(value);
  let active: string | null = null;
  for (const block of blocks) {
    if (!identity(block.blockId) || ids.has(block.blockId)) return false;
    ids.add(block.blockId);
    if (
      block.children != null ||
      (block.level != null && Number(block.level) !== 0)
    )
      return false;
    if (block.groupKind != null) {
      if (
        block.type !== "section" ||
        !["date", "unit", "custom"].includes(String(block.groupKind)) ||
        block.parentGroupId != null ||
        block.items != null ||
        typeof block.title !== "string" ||
        !block.title.trim() ||
        block.title.length > 100
      )
        return false;
      if (block.groupKind === "custom" && block.groupValue != null)
        return false;
      if (block.groupKind === "date" && !validDate(String(block.groupValue)))
        return false;
      if (
        block.groupKind === "unit" &&
        (typeof block.groupValue !== "string" ||
          !block.groupValue.trim() ||
          block.groupValue.length > 100)
      )
        return false;
      active = block.blockId;
    } else {
      if (
        !["item", "note", "checklist"].includes(String(block.type)) ||
        block.groupValue != null
      )
        return false;
      if (block.items != null && block.type !== "checklist") return false;
      if (
        block.parentGroupId != null &&
        (!identity(block.parentGroupId) || block.parentGroupId !== active)
      )
        return false;
      if (block.parentGroupId == null) active = null;
    }
  }
  return true;
}
