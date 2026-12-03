import Decimal from "decimal.js";
import type { DocumentRecord } from "./document-contracts";

/**
 * Receipt list presentation helpers. They mirror the Flutter receipt register
 * (`receipts/views/group_receipts_view.dart`) and only format or add up the
 * amounts the server already calculated.
 */

type Amount = string | number | null | undefined;

/** Issue date, falling back to the registration date for drafts (Flutter). */
export function receiptDate(row: DocumentRecord): string | undefined {
  const value = row.issueDate || row.registeredAt || row.createdAt;
  return value && Number.isFinite(Date.parse(value)) ? value : undefined;
}

/** `YYYY-MM` month used for grouping, sorting and the date filter. */
export const receiptMonth = (row: DocumentRecord) =>
  receiptDate(row)?.slice(0, 7) ?? "";

/** Receipts carry no currency of their own; Flutter shows them in euros. */
export const receiptCurrency = (row: DocumentRecord) =>
  row.currency || row.issuerSnapshot?.currency || "EUR";

/** Recalculated server totals take precedence over legacy top-level values. */
export function receiptAmount(
  row: DocumentRecord,
  key: "subtotal" | "total",
): Amount {
  return row.totals?.[key] ?? row[key];
}

export type ReceiptDelivery = "sent" | "failed" | "not_sent";
export function receiptDelivery(row: DocumentRecord): ReceiptDelivery {
  const value = (row.deliveryStatus ?? "").trim().toLowerCase();
  if (value === "sent" || value === "delivered") return "sent";
  if (value === "failed") return "failed";
  return "not_sent";
}

/** Text the toolbar search matches: number, client, line concepts and notes. */
export function receiptSearchText(
  row: DocumentRecord,
  number: string,
  client: string,
): string {
  const concepts = (row.lines ?? [])
    .map((line) =>
      typeof line.description === "string" ? line.description : "",
    )
    .join(" ");
  const total = receiptAmount(row, "total");
  const amount = total == null ? "" : String(total);
  return [number, client, concepts, row.notes ?? "", amount, amount.replace(".", ",")]
    .join(" ");
}

/** Adds up server amounts per currency; missing values mark the sum incomplete. */
export function summarizeReceipts(rows: DocumentRecord[]) {
  const currencies = new Map<string, { subtotal: Decimal; total: Decimal }>();
  let incomplete = false;
  for (const row of rows) {
    const currency = receiptCurrency(row);
    const group = currencies.get(currency) ?? {
      subtotal: new Decimal(0),
      total: new Decimal(0),
    };
    for (const key of ["subtotal", "total"] as const) {
      const value = receiptAmount(row, key);
      if (value == null) incomplete = true;
      else group[key] = group[key].plus(value);
    }
    currencies.set(currency, group);
  }
  return { currencies, incomplete };
}
