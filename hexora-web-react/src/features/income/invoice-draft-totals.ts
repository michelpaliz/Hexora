import {
  editableLine,
  type DocumentForm,
  type EditorLine,
} from "./document-contracts";
export type DraftAmounts = {
  subtotal: number;
  taxTotal: number;
  total: number;
};
// Mirrors backend blockValidation.computeTotalsFromBlocks and invoiceAmounts.
// Presentation only: estimates never enter the save payload or replace server totals.
const round = (value: number) =>
  Math.round((value + Number.EPSILON) * 100) / 100;
function numeric(value: string) {
  if (!/^\d+(?:\.\d+)?$/.test(value)) throw new Error("Invalid amount");
  const number = Number(value);
  if (!Number.isFinite(number) || number > 1e12)
    throw new Error("Invalid amount");
  return number;
}
export function invoiceLineAmounts(line: EditorLine): DraftAmounts | null {
  try {
    const qty = numeric(line.quantity),
      price = numeric(line.price),
      tax = numeric(line.tax),
      discount = numeric(line.discount);
    if (tax > 100 || discount > 100) return null;
    const stored = (key: string, fallback: number) =>
      !line.numericDirty && Number.isFinite(Number(line.raw[key]))
        ? Number(line.raw[key])
        : fallback;
    const gross = qty * price;
    const subtotal = stored("lineSubtotal", gross - (gross * discount) / 100);
    const taxTotal = stored("lineTax", (subtotal * tax) / 100);
    const total = stored("lineTotal", subtotal + taxTotal);
    return [subtotal, taxTotal, total].every(Number.isFinite)
      ? { subtotal, taxTotal, total }
      : null;
  } catch {
    return null;
  }
}
export function invoiceDraftBreakdown(form: DocumentForm) {
  const buckets = new Map<number, { base: number; tax: number }>();
  for (const line of form.lines) {
    if (line.raw.isBillable === false) continue;
    if (!editableLine(line, "invoice")) {
      if (
        ![
          "section",
          "subsection",
          "note",
          "checklist",
          "pageBreak",
          "date",
          "divider",
        ].includes(String(line.raw.type))
      )
        return null;
      continue;
    }
    const amounts = invoiceLineAmounts(line);
    if (!amounts) return null;
    const rate = numeric(line.tax),
      bucket = buckets.get(rate) ?? { base: 0, tax: 0 };
    bucket.base += amounts.subtotal;
    bucket.tax += amounts.taxTotal;
    buckets.set(rate, bucket);
  }
  const source = [...buckets.entries()].map(([rate, b]) => ({
    rate,
    base: round(b.base),
    tax: round(b.tax),
  }));
  const base = round(source.reduce((sum, b) => sum + b.base, 0));
  const amount = Math.max(0, Number(form.source?.discountAmount || 0));
  const percent = Math.max(
    0,
    Math.min(100, Number(form.source?.discountPercent || 0)),
  );
  const discount = Math.min(
    base,
    round(amount > 0 ? amount : (base * percent) / 100),
  );
  let running = 0;
  const adjusted =
    discount > 0 && base > 0
      ? source.map((b, index) => {
          const value = Math.max(
            0,
            index === source.length - 1
              ? round(base - discount - running)
              : round(b.base * (1 - discount / base)),
          );
          running += value;
          return { rate: b.rate, base: value, tax: round((value * b.rate) / 100) };
        })
      : source;
  const subtotal = round(adjusted.reduce((sum, b) => sum + b.base, 0));
  const taxTotal = round(adjusted.reduce((sum, b) => sum + b.tax, 0));
  return { subtotal, taxTotal, total: round(subtotal + taxTotal), discount, buckets: adjusted };
}

export function invoiceDraftAmounts(form: DocumentForm): DraftAmounts | null {
  const result = invoiceDraftBreakdown(form);
  return result ? { subtotal: result.subtotal, taxTotal: result.taxTotal, total: result.total } : null;
}
