import { z } from "zod";
export const serviceSchema = z
  .object({
    _id: z.string().min(1).optional(),
    id: z.string().min(1).optional(),
    groupId: z.string().min(1),
    name: z.string(),
    isActive: z.boolean(),
    defaultMinutes: z.number().finite().nonnegative().nullish(),
    workEnvironment: z.enum(["indoor", "outdoor", "mixed"]).nullish(),
    weatherSensitive: z.boolean().nullish(),
    color: z
      .string()
      .regex(/^#([0-9a-f]{3}|[0-9a-f]{6})$/i)
      .nullish(),
  })
  .refine((value) => !!(value.id || value._id))
  .transform((value) => ({ ...value, id: value._id || value.id! }));
const pageSchema = z.object({
  items: z.array(serviceSchema),
  total: z.number().int().nonnegative(),
  limit: z.number().int().positive(),
  skip: z.number().int().nonnegative(),
  hasMore: z.boolean(),
});
export function parseServices(data: unknown, groupId: string) {
  const page = pageSchema.parse(data);
  if (page.items.some((service) => service.groupId !== groupId))
    throw new Error("Business scope mismatch");
  return page;
}
export function formatDuration(
  minutes: number | null | undefined,
  locale: string,
) {
  return minutes == null
    ? "—"
    : new Intl.NumberFormat(locale, {
        style: "unit",
        unit: "minute",
        unitDisplay: "short",
      }).format(minutes);
}

export type Service = z.infer<typeof serviceSchema>;
export const serviceColors = [
  "#3b82f6",
  "#10b981",
  "#f59e0b",
  "#ef4444",
  "#8b5cf6",
  "#06b6d4",
];
export function servicePayload(values: Record<string, string>) {
  const name = values.name?.trim();
  if (!name) throw new Error("name");
  const minutes = values.minutes?.trim() || "";
  if (
    minutes &&
    (!/^\d+$/.test(minutes) || !Number.isSafeInteger(Number(minutes)))
  )
    throw new Error("minutes");
  return {
    name,
    defaultMinutes: minutes ? Number(minutes) : null,
    color: z
      .string()
      .regex(/^#([0-9a-f]{3}|[0-9a-f]{6})$/i)
      .parse(values.color),
    ...(values.environment === "unspecified"
      ? {}
      : {
          workEnvironment: z
            .enum(["indoor", "outdoor", "mixed"])
            .parse(values.environment),
        }),
    weatherSensitive: values.weather === "true",
    isActive: values.active !== "false",
  };
}
