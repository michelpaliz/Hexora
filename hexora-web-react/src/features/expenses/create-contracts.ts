export function expenseAmount(value = "") {
  const normalized = value.trim().replace(",", ".");
  return /^\d+(\.\d{1,2})?$/.test(normalized) &&
    Number.isFinite(Number(normalized))
    ? Number(normalized)
    : null;
}
export function expenseDataValid(v: Record<string, string>) {
  const date = (s: string) =>
    /^\d{4}-\d{2}-\d{2}$/.test(s) &&
    Number.isFinite(Date.parse(s)) &&
    new Date(s).toISOString().slice(0, 10) === s;
  const base = expenseAmount(v.subtotal),
    tax = expenseAmount(v.taxTotal),
    total = expenseAmount(v.total);
  return (
    !!v.vendorName?.trim() &&
    date(v.issueDate || "") &&
    (!v.dueDate || date(v.dueDate)) &&
    /^[A-Z]{3}$/.test(v.currency || "") &&
    base !== null &&
    tax !== null &&
    total !== null &&
    Math.abs(
      Math.round(base * 100) + Math.round(tax * 100) - Math.round(total * 100),
    ) <= 5
  );
}
export function expensePayload(
  v: Record<string, string>,
  file: File,
  groupId: string,
) {
  if (!expenseDataValid(v) || !groupId) throw new Error("Invalid expense");
  const body = new FormData();
  body.set("file", file);
  body.set("groupId", groupId);
  for (const key of [
    "vendorName",
    "vendorTaxId",
    "invoiceNumber",
    "issueDate",
    "dueDate",
    "currency",
    "notes",
  ])
    if (v[key]?.trim()) body.set(key, v[key].trim());
  for (const key of ["subtotal", "taxTotal", "total"])
    body.set(key, String(expenseAmount(v[key])));
  body.set("useSummaryTotals", "true");
  body.set("taxSource", "summary");
  const base = expenseAmount(v.subtotal)!,
    tax = expenseAmount(v.taxTotal)!;
  body.set(
    "vatBreakdown[0][rate]",
    String(base <= 0 ? 0 : Number(((tax / base) * 100).toFixed(2))),
  );
  body.set("vatBreakdown[0][base]", String(base));
  body.set("vatBreakdown[0][tax]", String(tax));
  return body;
}
export function validExpenseFile(file: File) {
  return (
    file.size > 0 &&
    file.size <= 10 * 1024 * 1024 &&
    ["application/pdf", "image/png", "image/jpeg", "image/webp"].includes(
      file.type,
    )
  );
}
