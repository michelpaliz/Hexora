import { z } from "zod";
import { workerAccountSchema } from "@/features/workers/contracts";

const id = z.string().min(1);
const identity = z
  .object({ _id: id.optional(), id: id.optional() })
  .refine((v) => !!(v._id || v.id));
export const userSchema = identity.safeExtend({
  userName: id,
  photoUrl: z.string().nullish(),
  workerAccount: workerAccountSchema.nullish(),
  name: z.string().nullable().optional(),
  location: z.string().nullish(),
});
export const businessSchema = identity.safeExtend({
  ownerId: z.string().nullish(),
  userRoles: z.record(z.string(), z.string()).nullish(),
  name: id,
  description: z.string().nullish(),
  /** Existing free-text group field (required at creation); display only. */
  businessType: z.string().nullish(),
  photoUrl: z.string().nullish(),
  subscription: z.unknown().optional(),
  features: z.object({ premiumBanking: z.boolean().optional(), premiumRoutes: z.boolean().optional(), premiumEmail: z.boolean().optional(), premiumAiChat: z.boolean().optional() }).nullish(),
});
export const permissionsSchema = z.object({
  groupId: id,
  currentUserRole: z.string(),
  permissions: z.object({
    canViewAllData: z.boolean(),
    canManageBilling: z.boolean(),
  }),
});
const money = z
  .union([z.number().finite(), z.string().regex(/^-?\d+(\.\d+)?$/)])
  .nullable()
  .optional();
const recurrenceReference = z.union([z.string(), z.object({ _id: z.string().nullish(), id: z.string().nullish() })]).nullish().catch(null);
export const invoiceSchema = identity
  .safeExtend({
    groupId: id,
    invoiceNumber: z
      .string()
      .nullish()
      .transform((value) => value ?? ""),
    clientName: z.string().nullable().optional(),
    billingName: z.string().nullable().optional(),
    clientSnapshot: z
      .object({
        name: z.string().nullish(),
        legalName: z.string().nullish(),
        billingName: z.string().nullish(),
      })
      .passthrough()
      .nullable()
      .optional(),
    status: z.string(),
    paymentStatus: z.string().nullable().optional(),
    deliveryStatus: z.string().nullish(),
    recurringSeriesId: recurrenceReference,
    seriesId: recurrenceReference,
    recurrenceSeriesId: recurrenceReference,
    occurrenceDate: z.string().nullish().catch(null),
    isLinked: z.boolean().nullish(),
    linked: z.boolean().nullish(),
    linkedEntriesCount: z.number().int().nonnegative().nullish(),
    currency: z
      .string()
      .regex(/^[A-Z]{3}$/)
      .nullable()
      .optional(),
    issueDate: z.string().nullable().optional(),
    createdAt: z.string().optional(),
    total: money,
    subtotal: money,
    taxTotal: money,
    totals: z
      .object({ total: money, subtotal: money, taxTotal: money })
      .optional(),
  })
  .transform((v) => ({
    ...v,
    id: v._id || v.id!,
    clientName:
      v.clientName ||
      v.billingName ||
      v.clientSnapshot?.billingName ||
      v.clientSnapshot?.legalName ||
      v.clientSnapshot?.name ||
      "—",
    total: v.totals?.total ?? v.total ?? null,
    subtotal: v.totals?.subtotal ?? v.subtotal ?? null,
    taxTotal: v.totals?.taxTotal ?? v.taxTotal ?? null,
  }));
export type User = z.infer<typeof userSchema>;
export type Business = z.infer<typeof businessSchema>;
export type Invoice = z.infer<typeof invoiceSchema>;
export const entityId = (v: { _id?: string; id?: string }) => v._id || v.id!;

export function parseTokens(value: unknown, fallbackRefresh?: string) {
  const root = z.record(z.string(), z.unknown()).parse(value);
  const nested =
    root.tokens && typeof root.tokens === "object"
      ? (root.tokens as Record<string, unknown>)
      : {};
  return z.object({ accessToken: id, refreshToken: id }).parse({
    accessToken:
      root.accessToken ??
      root.access_token ??
      nested.accessToken ??
      nested.access_token,
    refreshToken:
      root.refreshToken ??
      root.refresh_token ??
      nested.refreshToken ??
      nested.refresh_token ??
      fallbackRefresh,
  });
}
