import Decimal from "decimal.js";
import type { Invoice } from "@/services/contracts";
export function summarize(invoices: Invoice[]) {
  const currencies = new Map<
    string,
    { subtotal: Decimal; taxTotal: Decimal; total: Decimal }
  >();
  let incomplete = false;
  for (const invoice of invoices) {
    if (!invoice.currency) {
      incomplete = true;
      continue;
    }
    const group = currencies.get(invoice.currency) || {
      subtotal: new Decimal(0),
      taxTotal: new Decimal(0),
      total: new Decimal(0),
    };
    for (const key of ["subtotal", "taxTotal", "total"] as const) {
      if (invoice[key] == null) incomplete = true;
      else group[key] = group[key].plus(invoice[key]);
    }
    currencies.set(invoice.currency, group);
  }
  return { currencies, incomplete };
}
export function formatMoney(
  value: string | number | null,
  currency: string | null | undefined,
  locale: string,
) {
  if (value === null || !currency) return "—";
  return new Intl.NumberFormat(locale, { style: "currency", currency }).format(
    Number(value),
  );
}
