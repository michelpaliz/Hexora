import { z } from "zod";

const document = z.object({
  id: z.string().min(1),
  documentKind: z.enum(["invoice", "expense"]),
  documentNumber: z.string().nullish(),
  issueDate: z.string().nullish(),
  total: z.number().finite(),
  currency: z.string().regex(/^[A-Z]{3}$/),
  counterpartyName: z.string().nullish(),
  alreadyLinked: z.boolean().default(false),
  linkedEntriesCount: z.number().int().nonnegative().default(0),
  linkedEntryId: z.string().nullish(),
});
const suggestion = z.object({
  suggestionId: z.string().min(1),
  rank: z.number().int().nonnegative(),
  direction: z.enum(["income", "expense"]),
  totalAmount: z.number().finite(),
  amountDelta: z.number().finite(),
  score: z.number().min(0).max(1),
  counterpartyName: z.string().nullish(),
  alreadyLinkedCount: z.number().nonnegative().default(0),
  reasonLabels: z.array(z.string()).default([]),
  documents: z.array(document).min(1).max(3),
  apply: z.object({ supported: z.boolean() }),
  ai: z
    .object({
      confidence: z.number().min(0).max(1),
      rationale: z.string().nullish(),
      flagLabels: z.array(z.string()).default([]),
    })
    .nullish(),
});
export type BankMatch = z.infer<typeof suggestion>;
export function parseBankMatches(
  value: unknown,
  entryId: string,
  negative: boolean,
) {
  const result = z
    .object({
      entryId: z.string(),
      direction: z.enum(["income", "expense", "unknown"]),
      aiUsed: z.boolean().default(false),
      suggestions: z.array(suggestion),
    })
    .parse(value);
  const direction = negative ? "expense" : "income";
  if (
    result.entryId !== entryId ||
    (result.direction !== direction &&
      !(result.direction === "unknown" && !result.suggestions.length)) ||
    new Set(result.suggestions.map((s) => s.suggestionId)).size !==
      result.suggestions.length ||
    result.suggestions.some(
      (s) =>
        s.direction !== direction ||
        new Set(s.documents.map((d) => d.id)).size !== s.documents.length ||
        s.documents.some(
          (d) => d.documentKind !== (negative ? "expense" : "invoice"),
        ),
    )
  )
    throw new Error("Invalid match scope");
  return result;
}
export const matchLinked = (s: BankMatch) =>
  s.alreadyLinkedCount > 0 ||
  s.documents.some(
    (d) => d.alreadyLinked || d.linkedEntriesCount > 0 || !!d.linkedEntryId,
  );
