import { z } from "zod";
export const frequencies = [
  "daily",
  "weekly",
  "monthly",
  "bimensual",
  "trimestral",
  "yearly",
] as const;
const text = z.string().nullish();
const date = z
  .string()
  .refine((v) => Number.isFinite(Date.parse(v)))
  .nullish();
const identity = z.union([
  z.string().min(1),
  z.object({ _id: z.string().min(1), name: text }).transform((v) => v._id),
]);
const line = z.looseObject({
  description: z.string(),
  quantity: z.number().finite(),
  unitPrice: z.number().finite(),
  taxRate: z.number().finite(),
  unit: text,
  unitLabel: text,
});
export const seriesSchema = z
  .looseObject({
    _id: z.string().optional(),
    id: z.string().optional(),
    groupId: identity,
    clientId: identity,
    clientName: text,
    name: z.string(),
    status: z.enum(["active", "paused", "canceled", "completed"]),
    frequency: z
      .enum([...frequencies, "trimestal"])
      .transform((v) => (v === "trimestal" ? ("trimestral" as const) : v)),
    interval: z.number().int().positive().default(1),
    startDate: date,
    endDate: date,
    nextRunAt: date,
    lastRunAt: date,
    count: z.number().int().positive().nullish(),
    runCount: z.number().int().nonnegative().optional(),
    timezone: text,
    timeOfDay: text,
    invoiceTimeOfDay: text,
    billDay: z.number().int().nullish(),
    exceptions: z.array(z.string()).default([]),
    currency: z
      .string()
      .regex(/^[A-Z]{3}$/)
      .default("EUR"),
    notes: text,
    lines: z.array(line).default([]),
    totals: z
      .object({
        subtotal: z.number().finite().nullish(),
        taxTotal: z.number().finite().nullish(),
        total: z.number().finite().nullish(),
      })
      .nullish(),
    total: z.number().finite().nullish(),
    grandTotal: z.number().finite().nullish(),
    discountAmount: z.number().finite().default(0),
    discountPercent: z.number().finite().default(0),
    invoiceDateMode: z
      .enum(["execution_day", "fixed_day", "offset_days"])
      .default("execution_day"),
    invoiceDateDay: z.number().int().nullish(),
    invoiceDateOffsetDays: z.number().int().nullish(),
    invoiceDateClampPolicy: z
      .enum(["end_of_month", "error"])
      .default("end_of_month"),
    updatedAt: text,
  })
  .refine((v) => !!(v._id || v.id))
  .transform((v) => ({ ...v, id: v._id || v.id! }));
export type Series = z.infer<typeof seriesSchema>;
export function parseSeries(
  value: unknown,
  groupId: string,
  id?: string,
): Series {
  const row = seriesSchema.parse(value);
  if (row.groupId !== groupId || (id && row.id !== id))
    throw new Error("Series scope mismatch");
  return row;
}
export function parseSeriesList(value: unknown, groupId: string) {
  const rows = z
    .union([
      z.array(z.unknown()),
      z.object({ series: z.array(z.unknown()) }).transform((v) => v.series),
      z.object({ items: z.array(z.unknown()) }).transform((v) => v.items),
    ])
    .parse(value);
  return rows.map((v) => parseSeries(v, groupId));
}
export const previewSchema = z.object({
  schedule: z.array(
    z.object({ executionAt: z.string().refine(v => Number.isFinite(Date.parse(v))), issueDate: date, error: text }),
  ),
  subtotal: z.number().finite(),
  taxTotal: z.number().finite(),
  total: z.number().finite(),
  currency: z.string(),
});
export const activitySchema = z.object({
  items: z.array(
    z.object({
      id: z.string(),
      type: z.string(),
      at: z.string(),
      reason: text,
      occurrenceDate: text,
      changedFields: z.array(z.string()).default([]),
      user: z.object({ name: z.string() }).nullish(),
      invoiceId: text,
    }),
  ),
  limited: z.boolean().optional(),
});
export type Form = {
  source?: Series;
  name: string;
  clientId: string;
  frequency: string;
  interval: string;
  startDate: string;
  endType: string;
  endDate: string;
  count: string;
  timezone: string;
  timeOfDay: string;
  invoiceTimeOfDay: string;
  billDay: string;
  exceptions: string;
  notes: string;
  currency: string;
  invoiceDateMode: string;
  invoiceDateDay: string;
  invoiceDateOffsetDays: string;
  invoiceDateClampPolicy: string;
  discountAmount: string;
  discountPercent: string;
  lines: {
    raw?: Record<string, unknown>;
    numericDirty?: boolean;
    description: string;
    quantity: string;
    unitPrice: string;
    taxRate: string;
    unit: string;
  }[];
  linesDirty: boolean;
};
export function newForm(s?: Series): Form {
  return {
    source: s,
    name: s?.name || "",
    clientId: s?.clientId || "",
    frequency: s?.frequency || "monthly",
    interval: String(s?.interval ?? 1),
    startDate: s?.startDate?.slice(0, 10) || "",
    endType: s?.endDate ? "date" : s?.count ? "count" : "never",
    endDate: s?.endDate?.slice(0, 10) || "",
    count: String(s?.count ?? 12),
    timezone: s?.timezone || "Europe/Madrid",
    timeOfDay: s?.timeOfDay || "09:00",
    invoiceTimeOfDay: s?.invoiceTimeOfDay || "",
    billDay: String(s?.billDay ?? 1),
    exceptions: s?.exceptions.map((d) => d.slice(0, 10)).join(", ") || "",
    notes: s?.notes || "",
    currency: s?.currency || "EUR",
    invoiceDateMode: s?.invoiceDateMode || "execution_day",
    invoiceDateDay: String(s?.invoiceDateDay ?? 1),
    invoiceDateOffsetDays: String(s?.invoiceDateOffsetDays ?? 0),
    invoiceDateClampPolicy: s?.invoiceDateClampPolicy || "end_of_month",
    discountAmount: String(s?.discountAmount ?? 0),
    discountPercent: String(s?.discountPercent ?? 0),
    linesDirty: !s,
    lines: s
      ? s.lines.map((l) => ({
          raw: { ...l },
          description: l.description,
          quantity: String(l.quantity),
          unitPrice: String(l.unitPrice),
          taxRate: String(l.taxRate),
          unit: l.unit || "unit",
        }))
      : [
          {
            description: "",
            quantity: "1",
            unitPrice: "0",
            taxRate: "21",
            unit: "unit",
          },
        ],
  };
}
function number(
  v: string,
  min: number,
  max = Number.MAX_SAFE_INTEGER,
  integer = false,
) {
  if (!v.trim() || !/^[-+]?\d+(?:[.,]\d+)?$/.test(v.trim()))
    throw new Error("Invalid number");
  const n = Number(v.replace(",", "."));
  if (
    !Number.isFinite(n) ||
    n < min ||
    n > max ||
    (integer && !Number.isInteger(n))
  )
    throw new Error("Invalid number");
  return n;
}
function day(v: string) {
  if (
    !/^\d{4}-\d{2}-\d{2}$/.test(v) ||
    !Number.isFinite(Date.parse(v)) ||
    new Date(v).toISOString().slice(0, 10) !== v
  )
    throw new Error("Invalid date");
  return v;
}
export function payload(f: Form, groupId: string, preview = false) {
  if (!f.name.trim() || !f.clientId)
    throw new Error("Name and client required");
  new Intl.DateTimeFormat("en", { timeZone: f.timezone }).format();
  if (
    !/^([01]\d|2[0-3]):[0-5]\d$/.test(f.timeOfDay) ||
    (f.invoiceTimeOfDay &&
      !/^([01]\d|2[0-3]):[0-5]\d$/.test(f.invoiceTimeOfDay))
  )
    throw new Error("Invalid time");
  const frequency = z.enum(frequencies).parse(f.frequency);
  const startDate = day(f.startDate),
    endDate = f.endType === "date" ? day(f.endDate) : null;
  if (endDate && endDate < startDate) throw new Error("End before start");
  const invoiceDateMode = z
    .enum(["execution_day", "fixed_day", "offset_days"])
    .parse(f.invoiceDateMode);
  const lines = f.lines.map((l) => {
    const raw = { ...l.raw };
    if (l.numericDirty)
      for (const key of ["lineSubtotal", "lineTax", "lineTotal", "total"])
        delete raw[key];
    return {
      ...raw,
      description: z.string().trim().min(1).parse(l.description),
      quantity: number(l.quantity, 0),
      unitPrice: number(l.unitPrice, 0),
      taxRate: number(l.taxRate, 0, 100),
      unit: l.unit,
    };
  });
  if (!lines.length || !lines.some((l) => l.quantity > 0))
    throw new Error("Lines required");
  return {
    ...(!f.source ? { groupId, clientId: f.clientId, status: "active" } : {}),
    name: f.name.trim(),
    frequency,
    interval: number(f.interval, 1, 1000, true),
    startDate,
    endDate,
    count: f.endType === "count" ? number(f.count, 1, 100000, true) : null,
    timezone: f.timezone,
    timeOfDay: f.timeOfDay,
    invoiceTimeOfDay: f.invoiceTimeOfDay || null,
    billDay:
      frequency === "weekly"
        ? number(f.billDay, 0, 6, true)
        : ["monthly", "bimensual", "trimestral"].includes(frequency)
          ? number(f.billDay, 1, 31, true)
          : null,
    exceptions: [
      ...new Set(
        f.exceptions
          .split(",")
          .map((s) => s.trim())
          .filter(Boolean)
          .map(day),
      ),
    ],
    invoiceDateMode,
    invoiceDateDay:
      invoiceDateMode === "fixed_day"
        ? number(f.invoiceDateDay, 1, 31, true)
        : null,
    invoiceDateOffsetDays:
      invoiceDateMode === "offset_days"
        ? number(f.invoiceDateOffsetDays, -365, 365, true)
        : null,
    invoiceDateClampPolicy: z
      .enum(["end_of_month", "error"])
      .parse(f.invoiceDateClampPolicy),
    notes: f.notes,
    currency: z
      .string()
      .regex(/^[A-Z]{3}$/)
      .parse(f.currency),
    discountAmount: number(f.discountAmount, 0),
    discountPercent: number(f.discountPercent, 0, 100),
    ...(!f.source || f.linesDirty || preview ? { lines } : {}),
  };
}
export function revision(s: Series) {
  return JSON.stringify([
    s.updatedAt,
    s.status,
    s.name,
    s.frequency,
    s.interval,
    s.startDate,
    s.endDate,
    s.count,
    s.billDay,
    s.timezone,
    s.timeOfDay,
    s.invoiceTimeOfDay,
    s.exceptions,
    s.invoiceDateMode,
    s.invoiceDateDay,
    s.invoiceDateOffsetDays,
    s.invoiceDateClampPolicy,
    s.lines,
    s.discountAmount,
    s.discountPercent,
    s.notes,
    s.currency,
  ]);
}
