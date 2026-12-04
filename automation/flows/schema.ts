import { z } from "zod";
const id = z.string().regex(/^[a-z0-9-]{1,80}$/);
const target = z
  .object({
    role: z
      .enum([
        "button",
        "tab",
        "dialog",
        "heading",
        "link",
        "textbox",
        "combobox",
        "menuitem",
      ])
      .optional(),
    name: z.string().max(200).optional(),
    nameIncludes: z.string().max(200).optional(),
    label: z.string().max(200).optional(),
    testId: z.string().max(100).optional(),
    component: z.enum(["pdf-page", "mobile-steps", "manual-mode"]).optional(),
    // Reviewed component scopes, not arbitrary executable selectors.
    scope: z.enum(["editor", "detail", "footer"]).optional(),
  })
  .strict()
  .refine(
    (t) =>
      Number(!!t.role) +
        Number(!!t.label) +
        Number(!!t.testId) +
        Number(!!t.component) ===
        1 &&
      (!t.role || !!t.name || !!t.nameIncludes),
  );
const base = {
  id,
  timeout: z.number().int().min(100).max(120000).optional(),
  failure: z.enum(["abort", "continue"]).default("abort"),
  optional: z.boolean().default(false),
  reason: z.string().max(200).optional(),
};
export const stepSchema = z.discriminatedUnion("action", [
  z
    .object({
      ...base,
      action: z.literal("navigate"),
      route: z.enum(["invoices", "createInvoice"]),
    })
    .strict(),
  z
    .object({
      ...base,
      action: z.enum([
        "click",
        "open-tab",
        "open-dialog",
        "close-dialog",
        "wait",
        "verify",
      ]),
      target,
    })
    .strict(),
  z
    .object({
      ...base,
      action: z.enum(["fill", "select"]),
      target,
      value: z.string().max(2000),
    })
    .strict(),
  z.object({ ...base, action: z.literal("scroll"), target }).strict(),
  z
    .object({
      ...base,
      action: z.literal("screenshot"),
      state: z.string().max(120),
      fullPage: z.boolean().default(false),
      ready: target,
    })
    .strict(),
]);
export const flowSchema = z
  .object({
    id,
    moduleId: id,
    name: z.string(),
    description: z.string(),
    startRoute: z.literal("invoices"),
    environments: z.array(z.enum(["local", "staging"])).min(1),
    viewports: z.array(z.string()).min(1),
    requiredData: z.array(z.string()),
    risk: z.literal("read-only-with-local-editor-state"),
    enabled: z.boolean(),
    steps: z.array(stepSchema).min(1).max(100),
  })
  .strict()
  .superRefine((f, ctx) => {
    if (new Set(f.steps.map((s) => s.id)).size !== f.steps.length)
      ctx.addIssue({ code: "custom", message: "Duplicate step IDs" });
    for (const s of f.steps)
      if (s.optional && !s.reason)
        ctx.addIssue({
          code: "custom",
          message: "Optional steps require a reason",
        });
  });
export type Flow = z.infer<typeof flowSchema>;
export type Step = Flow["steps"][number];
export type Target = z.infer<typeof target>;
