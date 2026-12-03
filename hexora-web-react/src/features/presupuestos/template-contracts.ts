import { z } from "zod";
export const proposalContentSchema = z.looseObject({
  name: z.string().default(""),
  description: z.string().default(""),
  title: z.string().default(""),
  subtitle: z.string().default(""),
  intro: z.string().default(""),
  watermark: z.string().default(""),
  variables: z.record(z.string(), z.unknown()).default({}),
  variableKeys: z.array(z.string()).optional(),
  computedVariables: z.record(z.string(), z.unknown()).nullish(),
  header: z.record(z.string(), z.unknown()).default({}),
  sections: z
    .array(
      z.looseObject({
        key: z.string(),
        order: z.number().optional(),
        title: z.string().default(""),
        body: z.string().default(""),
        items: z.array(z.string()).default([]),
        enabled: z.boolean().default(true),
        table: z
          .looseObject({
            columns: z.array(z.string()),
            rows: z.array(z.array(z.string())),
          })
          .nullish(),
      }),
    )
    .default([]),
  images: z
    .array(
      z.looseObject({
        slot: z.string(),
        label: z.string().default(""),
        url: z.string().default(""),
        blobName: z.string().default(""),
        enabled: z.boolean().default(true),
      }),
    )
    .default([]),
  variableFields: z
    .array(
      z.looseObject({
        key: z.string(),
        label: z.string(),
        isAutomatic: z.boolean().optional(),
        calculation: z.unknown().optional(),
        resolvedValue: z.unknown().optional(),
      }),
    )
    .optional(),
});
export type ProposalContent = z.infer<typeof proposalContentSchema>;
export function proposalPayload(content: ProposalContent) {
  const keys = [
    "name",
    "description",
    "pageLayout",
    "watermark",
    "title",
    "subtitle",
    "intro",
    "isDefault",
    "header",
    "variables",
    "variableKeys",
    "computedVariables",
    "sections",
    "images",
  ];
  return Object.fromEntries(
    keys.filter((k) => content[k] !== undefined).map((k) => [k, content[k]]),
  );
}
export function parseTemplates(value: unknown, groupId: string) {
  const result = z
    .object({
      templates: z.array(
        z.looseObject({
          _id: z.string().optional(),
          id: z.string().optional(),
          groupId: z.string(),
        }),
      ),
    })
    .parse(value);
  return result.templates.map((raw) => {
    if (raw.groupId !== groupId || !(raw.id || raw._id))
      throw new Error("Template scope mismatch");
    return {
      id: (raw.id || raw._id)!,
      content: proposalContentSchema.parse(raw),
    };
  });
}
export function parseDocumentContent(
  value: unknown,
  groupId: string,
  id: string,
) {
  const raw = z
    .object({
      presupuestoId: z.string(),
      groupId: z.string(),
      status: z.enum(["draft", "issued", "void"]),
      content: proposalContentSchema,
      variableFields: proposalContentSchema.shape.variableFields,
    })
    .parse(value);
  if (raw.presupuestoId !== id || raw.groupId !== groupId)
    throw new Error("Proposal scope mismatch");
  return {
    ...raw,
    content: { ...raw.content, variableFields: raw.variableFields },
  };
}
export function proposalVariables(content: ProposalContent) {
  const keys = new Set([
    ...(content.variableKeys || []),
    ...Object.keys(content.variables),
    ...(content.variableFields || []).map((f) => f.key),
  ]);
  const text = JSON.stringify([
    content.title,
    content.subtitle,
    content.intro,
    content.sections,
  ]);
  for (const match of text.matchAll(/\[([A-ZÁÉÍÓÚÑ][A-ZÁÉÍÓÚÑ0-9_]*)\]/g))
    keys.add(match[1]);
  return [...keys];
}
/** Content keys Flutter copies when duplicating a proposal as a new draft. */
const duplicateKeys = [
  "templateId",
  "header",
  "watermark",
  "title",
  "subtitle",
  "intro",
  "variables",
  "variableFields",
  "sections",
  "images",
  "totals",
  "seasonConfiguration",
] as const;
/**
 * Builds the POST /presupuestos/documents body for "Duplicate as draft".
 * Numbering, status and totals remain server-owned; only content is copied.
 */
export function duplicateProposalPayload(
  value: unknown,
  groupId: string,
  id: string,
  copySuffix: string,
) {
  const raw = z
    .object({
      presupuestoId: z.string(),
      groupId: z.string(),
      clientId: z.string().nullish(),
      content: z.record(z.string(), z.unknown()),
    })
    .parse(value);
  if (raw.presupuestoId !== id || raw.groupId !== groupId)
    throw new Error("Proposal scope mismatch");
  const content = raw.content;
  if (!Object.keys(content).length) throw new Error("Proposal content missing");
  const copied = Object.fromEntries(
    duplicateKeys
      .filter((key) => Object.hasOwn(content, key))
      .map((key) => [key, content[key]]),
  );
  const name = typeof content.name === "string" ? content.name.trim() : "";
  const clientId =
    raw.clientId ||
    (typeof content.clientId === "string" ? content.clientId : "");
  const variables = content.variables;
  const clientName =
    variables && typeof variables === "object" && !Array.isArray(variables)
      ? String((variables as Record<string, unknown>).CLIENTE ?? "").trim()
      : "";
  return {
    groupId,
    ...(clientName ? { clientName } : {}),
    ...copied,
    name: `${name || "Propuesta"} ${copySuffix}`,
    ...(clientId ? { clientId } : {}),
  };
}
/** Validates a created proposal response and returns its server ID. */
export function parseCreatedProposal(value: unknown, groupId: string) {
  const root = z
    .looseObject({ presupuesto: z.unknown().optional() })
    .parse(value);
  const raw = z
    .object({
      id: z.string().optional(),
      _id: z.string().optional(),
      groupId: z.string(),
    })
    .parse(root.presupuesto ?? value);
  const id = raw.id || raw._id;
  if (raw.groupId !== groupId || !id) throw new Error("Proposal scope mismatch");
  return id;
}
export function advancePayload(percent: string, base: string, tax: string) {
  const number = (v: string, max = 1e12) => {
    if (
      !/^\d+(\.\d+)?$/.test(v) ||
      !Number.isFinite(Number(v)) ||
      Number(v) > max
    )
      throw new Error("Invalid amount");
    return Number(v);
  };
  const p = number(percent, 100);
  if (!p) throw new Error("Invalid percentage");
  return {
    advanceConfig: {
      percent: p,
      ...(base ? { projectBaseAmount: number(base) } : {}),
      ...(tax ? { taxRate: number(tax, 100) } : {}),
    },
  };
}
