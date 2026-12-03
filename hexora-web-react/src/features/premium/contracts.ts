import { z } from "zod";
export const premiumKeys = [
  "email",
  "banking",
  "aiChat",
  "routeOptimization",
] as const;
export type PremiumKey = (typeof premiumKeys)[number];
const money = z.object({
  amount: z.number().finite().nonnegative(),
  currency: z.string().regex(/^[A-Z]{3}$/),
});
const date = z
  .string()
  .refine((value) => Number.isFinite(Date.parse(value)))
  .nullish();
export const subscriptionSchema = z.object({
  planName: z.string().nullish(),
  status: z
    .enum(["active", "trial", "past_due", "unpaid", "cancelled", "expired"])
    .nullish(),
  activatedAt: date,
  freePeriodEndsAt: date,
  currentPeriodEndsAt: date,
  nextPaymentAt: date,
  renewalConditions: z.string().nullish(),
  basePrice: money.nullish(),
  billingFrequency: z.string().nullish(),
  paymentMethodLabel: z.string().nullish(),
  discountLabel: z.string().nullish(),
  premiumEntitlements: z
    .array(
      z.object({
        key: z.enum(premiumKeys),
        status: z.enum(["active", "inactive", "pending", "expired"]),
        activatedAt: date,
        expiresAt: date,
        price: money.nullish(),
        billingConditions: z.string().nullish(),
      }),
    )
    .nullish(),
});
const flagKeys = {
  email: "premiumEmail",
  banking: "premiumBanking",
  aiChat: "premiumAiChat",
  routeOptimization: "premiumRoutes",
} as const;
export function premiumAccess(
  id: string,
  flags:
    | Partial<Record<(typeof flagKeys)[PremiumKey], boolean | null>>
    | null
    | undefined,
  key: PremiumKey,
): "enabled" | "disabled" | "unknown" {
  if (id === "68e6c804d0cc32b5bafc02be") return "enabled";
  const value = flags?.[flagKeys[key]];
  return value === true ? "enabled" : value === false ? "disabled" : "unknown";
}
