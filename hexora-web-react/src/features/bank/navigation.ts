/** Route identifiers also persist in workspace tabs; keep `bank` for movements. */
export const bankRoutes = {
  bank: { view: "transactions" },
  bankImport: { view: "imports" },
  bankOverview: { view: "analytics", report: "overview" },
  bankSplit: { view: "analytics", report: "split" },
  bankVolume: { view: "analytics", report: "volume" },
  bankAverageMovement: { view: "analytics", report: "averages" },
  bankTicket: { view: "analytics", report: "ticket" },
  bankTrends: { view: "analytics", report: "trends" },
  bankLinked: { view: "analytics", report: "linked" },
  bankActivity: { view: "analytics", report: "activity" },
  bankMerchants: { view: "analytics", report: "merchants" },
  bankComparison: { view: "analytics", report: "comparison" },
  bankStatus: { view: "analytics", report: "status" },
} as const;
export type BankDestination = keyof typeof bankRoutes;
export const bankDestinations = Object.keys(bankRoutes) as BankDestination[];
export const isBankDestination = (value: string): value is BankDestination =>
  Object.hasOwn(bankRoutes, value);
