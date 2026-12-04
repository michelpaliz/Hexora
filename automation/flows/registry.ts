import { invoices } from "./invoices/index.js";
export const registry = { invoices } as const;
export function getFlow(id: string) {
  if (id !== "invoices") throw new Error("Unknown flow");
  return registry[id];
}
