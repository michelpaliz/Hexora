import { it, expect } from "vitest";
import { premiumAccess, premiumKeys, subscriptionSchema } from "../src/features/premium/contracts";
import { businessSchema } from "../src/services/contracts";
it("preserves four feature flags and subscription terms from business payloads", () => {
  const business = businessSchema.parse({ id: "g", name: "Business", features: { premiumEmail: true, premiumBanking: false, premiumAiChat: false, premiumRoutes: true }, subscription: { planName: "Agreed plan", basePrice: { amount: 0, currency: "EUR" } } });
  expect(premiumAccess("g", business.features, "banking")).toBe("disabled");
  expect(premiumAccess("g", business.features, "routeOptimization")).toBe("enabled");
  expect(subscriptionSchema.parse(business.subscription).basePrice?.amount).toBe(0);
});
it("does not infer unknown access or invent plan terms", () => {
  expect(premiumAccess("g", undefined, "email")).toBe("unknown");
  expect(subscriptionSchema.parse({}).basePrice).toBeUndefined();
  for (const key of premiumKeys) expect(premiumAccess("68e6c804d0cc32b5bafc02be", undefined, key)).toBe("enabled");
});
it("rejects malformed financial and date records without using them as entitlements", () => {
  expect(subscriptionSchema.safeParse({ basePrice: { amount: -1, currency: "EUR" } }).success).toBe(false);
  expect(subscriptionSchema.safeParse({ nextPaymentAt: "invalid" }).success).toBe(false);
  expect(subscriptionSchema.safeParse({ status: "unknown" }).success).toBe(false);
  const plan = subscriptionSchema.parse({ premiumEntitlements: [{ key: "email", status: "active" }] });
  expect(plan.premiumEntitlements?.[0].status).toBe("active");
  expect(premiumAccess("g", { premiumEmail: false }, "email")).toBe("disabled");
});
