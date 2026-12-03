import { z } from "zod";
/** Mirrors Flutter PresupuestoKind: explicit values override legacy template inference. */
export function presupuestoKind(value: { presupuestoKind?: unknown; proposalTemplate?: unknown }) {
  if (value.presupuestoKind !== undefined) return typeof value.presupuestoKind === "string" && value.presupuestoKind.trim().toLowerCase() === "document" ? "document" : "structured";
  return value.proposalTemplate != null && typeof value.proposalTemplate === "object" && !Array.isArray(value.proposalTemplate) ? "document" : "structured";
}
const money = z
  .union([z.number().finite(), z.string().regex(/^-?\d+(\.\d+)?$/)])
  .nullish();
const schema = z
  .object({
    _id: z.string().min(1).optional(),
    id: z.string().min(1).optional(),
    groupId: z.string().min(1),
    presupuestoNumber: z.string().nullish(),
    clientName: z.string().nullish(),
    clientSnapshot: z
      .object({
        name: z.string().nullish(),
        clientName: z.string().nullish(),
        legalName: z.string().nullish(),
      })
      .nullish(),
    status: z.enum(["draft", "issued", "void"]),
    issueDate: z.string().nullish(),
    createdAt: z.string().nullish(),
    currency: z
      .string()
      .regex(/^[A-Z]{3}$/)
      .nullish(),
    totals: z
      .object({ subtotal: money, taxTotal: money, total: money })
      .nullish(),
    notes: z.string().nullish(),
    presupuestoKind: z.string().nullish(),
    proposalTemplate: z.record(z.string(), z.unknown()).nullish(),
  })
  .refine((v) => !!(v._id || v.id))
  .transform((v) => ({
    ...v,
    id: v._id || v.id!,
    clientName:
      v.clientSnapshot?.name ||
      v.clientSnapshot?.clientName ||
      v.clientSnapshot?.legalName ||
      v.clientName ||
      "—",
    kind: presupuestoKind(v),
  }));
export type Presupuesto = z.infer<typeof schema>;
export function parsePresupuestos(data: unknown, groupId: string) {
  const parsed = z
    .union([z.array(schema), z.object({ items: z.array(schema) })])
    .parse(data);
  const rows = Array.isArray(parsed) ? parsed : parsed.items;
  if (rows.some((row) => row.groupId !== groupId))
    throw new Error("Business scope mismatch");
  return rows;
}
export function pdfPath(row: Presupuesto) {
  return `/presupuestos/${encodeURIComponent(row.id)}/${row.kind === "document" ? "template-pdf" : "pdf"}${row.status === "draft" ? "/preview" : ""}`;
}
