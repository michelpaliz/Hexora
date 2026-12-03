import { z } from "zod";
const localized = z
  .union([
    z.string(),
    z.object({ es: z.string().optional(), en: z.string().optional() }),
  ])
  .nullish();
const action = z.object({
  id: z.string(),
  description: localized,
  tooltip: localized,
  example: localized,
  recommended: z.boolean().optional(),
  whenToUse: z.string().nullish(),
  examples: z.array(z.string()).optional(),
});
const root = z.object({
  scope: z.object({ groupId: z.string().nullish() }).optional(),
  blockTypes: z.array(action).optional(),
  actions: z.array(action).optional(),
});
export function parseInvoiceActionHelp(
  data: unknown,
  groupId: string,
  locale: string,
  exampleLabel: string,
  recommendedLabel: string,
): Record<string, string> {
  const envelope = z
    .object({ invoiceEditor: z.unknown().optional() })
    .parse(data);
  const parsed = root.parse(envelope.invoiceEditor ?? data);
  if (parsed.scope?.groupId && parsed.scope.groupId !== groupId)
    throw new Error("Capabilities scope mismatch");
  const resolve = (value: z.infer<typeof localized>) =>
    typeof value === "string"
      ? value.trim()
      : (
          (locale.startsWith("es")
            ? value?.es || value?.en
            : value?.en || value?.es) || ""
        ).trim();
  return Object.fromEntries(
    (parsed.blockTypes?.length ? parsed.blockTypes : parsed.actions || []).map(
      (item) => {
        const example = resolve(item.example);
        const examples =
          example && example !== "—" ? [example] : item.examples || [];
        const parts = [
          resolve(item.description),
          resolve(item.tooltip) || item.whenToUse?.trim(),
          ...examples
            .filter((v) => v.trim() && v !== "—")
            .map((v) => `${exampleLabel}: ${v}`),
          item.recommended ? recommendedLabel : "",
        ];
        return [item.id, [...new Set(parts.filter(Boolean))].join("\n")];
      },
    ),
  );
}
