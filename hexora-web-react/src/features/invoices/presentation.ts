import type { Invoice } from "@/services/contracts";

// Explicit server flags take precedence, as in Flutter. Payment is independent.
export function invoiceLinkState(
  invoice: Pick<Invoice, "isLinked" | "linked" | "linkedEntriesCount">,
) {
  const linked =
    invoice.isLinked ??
    invoice.linked ??
    (invoice.linkedEntriesCount == null
      ? null
      : invoice.linkedEntriesCount > 0);
  return linked == null ? "unknown" : linked ? "linked" : "unlinked";
}
export function invoiceMonth(
  invoice: Pick<Invoice, "issueDate" | "createdAt">,
) {
  const value = invoice.issueDate || invoice.createdAt;
  return value && !Number.isNaN(Date.parse(value)) ? value.slice(0, 7) : "";
}
