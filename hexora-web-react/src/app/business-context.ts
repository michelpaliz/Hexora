import { createContext, useContext } from "react";
import type { Business } from "@/services/contracts";

export const BusinessContext = createContext<{
  business: Business;
  canRead: boolean;
  canReadWorkers: boolean;
  canWriteDocuments: boolean;
} | null>(null);
export const useBusiness = () => {
  const context = useContext(BusinessContext);
  if (!context) throw new Error("Business required");
  return context;
};
