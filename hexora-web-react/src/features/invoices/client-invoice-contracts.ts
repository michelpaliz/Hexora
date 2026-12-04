import { api } from "@/services/api";
import { invoiceSchema } from "@/services/contracts";
import type { DocumentKind } from "@/features/income/document-contracts";
import { z } from "zod";
import {
  parseDocument,
  type DocumentRecord,
} from "@/features/income/document-contracts";
export const contractSchema = z
  .object({
    id: z.string().optional(),
    _id: z.string().optional(),
    groupId: z.string(),
    clientId: z.string(),
    title: z.string().nullish(),
    fileName: z.string(),
    status: z.string().nullish(),
    contractType: z.string().nullish(),
    startDate: z.string().nullish(),
    endDate: z.string().nullish(),
    renewalDate: z.string().nullish(),
    signedAt: z.string().nullish(),
    notes: z.string().nullish(),
    version: z.number().nullish(),
    isCurrent: z.boolean().optional(),
    tags: z.array(z.string()).optional(),
  })
  .refine((v) => !!(v.id || v._id))
  .transform((v) => ({ ...v, id: v.id || v._id! }));
export function parseClientContracts(
  value: unknown,
  groupId: string,
  clientId: string,
) {
  const rows = z
    .union([
      z.array(contractSchema),
      z
        .object({ contracts: z.array(contractSchema) })
        .transform((v) => v.contracts),
    ])
    .parse(value);
  if (rows.some((r) => r.groupId !== groupId || r.clientId !== clientId))
    throw new Error("Contract scope mismatch");
  return rows;
}
export function clientDocuments(
  value: unknown,
  groupId: string,
  clientId: string,
): DocumentRecord[] {
  return z
    .array(z.unknown())
    .parse(value)
    .map((v) => parseDocument(v, groupId))
    .filter((v) => v.clientId === clientId);
}

/** The existing client-document relationship queries, shared by both client views. */
export async function fetchClientDocuments(
  kind: DocumentKind,
  groupId: string,
  clientId: string,
  signal?: AbortSignal,
) {
  const params = new URLSearchParams({ groupId, clientId });
  const path =
    kind === "invoice"
      ? `/invoices/group/${encodeURIComponent(groupId)}`
      : kind === "receipt"
        ? `/receipts?${params}`
        : `/presupuestos/group/${encodeURIComponent(groupId)}?${params}`;
  const docs = clientDocuments(
    await api.request(path, { signal }),
    groupId,
    clientId,
  );
  if (kind === "invoice") docs.forEach((row) => invoiceSchema.parse(row));
  return docs;
}
