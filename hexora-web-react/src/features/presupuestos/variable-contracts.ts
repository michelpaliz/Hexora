import { z } from "zod";
const scalar = z
  .union([z.string(), z.number().finite(), z.boolean()])
  .nullish();
export const variableSchema = z.object({
  key: z.string().min(1),
  label: z.string(),
  value: scalar,
  resolvedValue: scalar,
  automaticValue: scalar,
  isAutomatic: z.boolean().default(false),
  occurrences: z.array(z.string()).default([]),
});
export type ProposalVariable = z.infer<typeof variableSchema>;
export function parseVariables(data: unknown, id: string) {
  const result = z
    .object({
      presupuestoId: z.string(),
      status: z.enum(["draft", "issued", "void"]),
      variables: z.array(variableSchema),
      unresolvedKeys: z.array(z.string()),
    })
    .parse(data);
  if (result.presupuestoId !== id)
    throw new Error("Variable document mismatch");
  return result;
}
export function automaticVariable(v: ProposalVariable) {
  return (
    v.isAutomatic ||
    ["FECHA", "DIA", "MES", "ANO", "AÑO"].includes(v.key.toUpperCase())
  );
}
export function variableChanges(
  rows: ProposalVariable[],
  edits: Record<string, string>,
) {
  const changes: Record<string, string | null> = {};
  for (const row of rows) {
    if (automaticVariable(row) || !Object.hasOwn(edits, row.key)) continue;
    const next = edits[row.key].trim();
    if (next.length > 2000) throw new Error("Variable too long");
    if (next !== String(row.value ?? "").trim())
      changes[row.key] = next || null;
  }
  if (Object.keys(changes).length > 100) throw new Error("Too many variables");
  return changes;
}
