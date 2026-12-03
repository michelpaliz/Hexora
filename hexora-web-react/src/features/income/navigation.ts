export const incomeHandoffs = [
  "organizeClients",
  "incomeAnalysis",
  "createClientService",
  "recurringInvoices",
  "invoiceSends",
  "createInvoice",
  "convertQuotation",
  "createQuotation",
  "receipts",
  "recurringReceipts",
  "createReceipt",
] as const;
export type IncomeHandoff = (typeof incomeHandoffs)[number];
export function isIncomeHandoff(_value: string): _value is IncomeHandoff {
  return false;
}
export function isIncomeWorkflow(value: string): value is IncomeHandoff {
  return ["organizeClients", "incomeAnalysis", "createClientService", "recurringInvoices", "invoiceSends", "convertQuotation", "recurringReceipts"].includes(value);
}
// Workflow route registry, not a menu. Presentation lives in app/navigation-tree.ts.
export const incomeDestinations = ['clients', 'invoices', 'presupuestos', ...incomeHandoffs] as const;
