import { z } from "zod";
export const workerAccountSchema = z.object({
  companyId: z.string().min(1).nullish(),
  permissions: z.array(z.string()).optional(),
});
export function canBrowseWorkers(
  role: string | undefined,
  groupId: string,
  account?: z.infer<typeof workerAccountSchema> | null,
) {
  if (account?.companyId)
    return (
      account.companyId === groupId &&
      (account.permissions ?? []).some(
        (p) => p === "time_tracking:read" || p === "time_tracking:manage",
      )
    );
  return role != null && ["owner", "admin", "co-admin"].includes(role);
}
const workerSchema = z
  .object({
    id: z.string().min(1).optional(),
    _id: z.string().min(1).optional(),
    groupId: z.string().min(1),
    displayName: z.string().nullish(),
    userId: z.string().nullish(),
    alias: z.string().nullish(),
    defaultHourlyRate: z.number().finite().nonnegative().nullish(),
    currency: z
      .string()
      .regex(/^[A-Z]{3}$/)
      .nullish(),
    advanceAmount: z.number().finite().nonnegative().optional(),
    status: z.enum(["active", "archived"]),
    roleTag: z.string().nullish(),
    operationalRole: z.enum(["worker", "supervisor"]).optional(),
    externalId: z.string().nullish(),
    notes: z.string().nullish(),
    hasAccount: z.boolean().optional(),
    account: z
      .object({
        username: z.string().nullish(),
        active: z.boolean().optional(),
      })
      .nullish(),
  })
  .refine((v) => !!(v.id || v._id))
  .transform((v) => ({ ...v, id: v.id || v._id! }));
export type Worker = z.infer<typeof workerSchema>;
export function parseWorkers(data: unknown, groupId: string) {
  const workers = z.array(workerSchema).parse(data);
  if (workers.some((v) => v.groupId !== groupId))
    throw new Error("Business scope mismatch");
  return workers;
}
export function workerName(worker: Worker) {
  return (
    worker.displayName?.trim() ||
    worker.account?.username?.trim() ||
    worker.externalId?.trim() ||
    worker.id
  );
}
export function filterWorkers(workers: Worker[], search: string) {
  const q = search.trim().toLocaleLowerCase();
  return workers.filter((v) =>
    [workerName(v), v.roleTag, v.externalId, v.account?.username].some((text) =>
      text?.toLocaleLowerCase().includes(q),
    ),
  );
}

export function partnerRole(
  worker: Worker,
  business: {
    ownerId?: string | null;
    userRoles?: Record<string, string> | null;
  },
) {
  if (!worker.userId) return null;
  if (worker.userId === business.ownerId) return "owner";
  const role = business.userRoles?.[worker.userId]?.trim().toLowerCase();
  return role && ["owner", "admin", "co-admin"].includes(role) ? role : null;
}
export function monthRange(month: string) {
  if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(month)) throw new Error("Invalid month");
  const [year, value] = month.split("-").map(Number);
  return {
    from: new Date(Date.UTC(year, value - 1, 1)).toISOString(),
    to: new Date(Date.UTC(year, value, 1)).toISOString(),
  };
}
const finiteValue = z
  .union([z.number(), z.string().regex(/^-?\d+(\.\d+)?$/)])
  .transform(Number)
  .pipe(z.number().finite());
const timestamp = z
  .string()
  .refine((value) => Number.isFinite(Date.parse(value)), "Invalid timestamp");
const entrySchema = z
  .object({
    id: z.string().optional(),
    _id: z.string().optional(),
    groupId: z.string().optional(),
    workerId: z.string().min(1),
    startedAt: timestamp,
    endedAt: timestamp.nullish(),
    durationMinutes: finiteValue.pipe(z.number().nonnegative()).nullish(),
    breakMinutes: finiteValue.pipe(z.number().nonnegative()).nullish(),
    notes: z.string().nullish(),
    locked: z.boolean().optional(),
  })
  .transform((row) => ({
    ...row,
    id: row.id || row._id,
    durationMinutes:
      row.durationMinutes ??
      (row.endedAt
        ? Math.max(
            0,
            Math.floor(
              (Date.parse(row.endedAt) - Date.parse(row.startedAt)) / 60000,
            ) - (row.breakMinutes || 0),
          )
        : null),
  }));
export type TimeEntry = z.infer<typeof entrySchema>;
export function parseEntries(
  value: unknown,
  groupId: string,
  workerId: string,
) {
  // Flutter also accepts older start/end and snake_case wire names.
  const rows = z
    .array(z.record(z.string(), z.unknown()))
    .parse(value)
    .map((row) =>
      entrySchema.parse({
        ...row,
        workerId: row.workerId ?? row.worker_id,
        startedAt: row.startedAt ?? row.start,
        endedAt: row.endedAt ?? row.end,
        durationMinutes: row.durationMinutes ?? row.duration_minutes,
      }),
    );
  if (
    rows.some(
      (row) =>
        (row.groupId != null && row.groupId !== groupId) ||
        row.workerId !== workerId,
    )
  )
    throw new Error("Time entry scope mismatch");
  return rows;
}
export function parseWorkerTotals(value: unknown, workerId: string) {
  const totals = z
    .object({
      workerId: z.string().optional(),
      totalHours: finiteValue,
      totalPay: finiteValue,
      currency: z.string().regex(/^[A-Z]{3}$/),
      advanceAmount: finiteValue.optional(),
      netPay: finiteValue.optional(),
    })
    .parse(value);
  if (totals.workerId != null && totals.workerId !== workerId)
    throw new Error("Worker totals scope mismatch");
  return totals;
}
// Match Flutter's device-local month boundaries, including daylight-saving changes.
export function workerMonthRange(month: string) {
  monthRange(month);
  const [year, value] = month.split("-").map(Number);
  return {
    from: new Date(year, value - 1, 1).toISOString(),
    to: new Date(year, value, 1).toISOString(),
  };
}
export function timeEntryPayload(
  values: Record<string, string>,
  workerId: string,
) {
  const start = new Date(values.startedAt),
    end = new Date(values.endedAt);
  const pause = Number(values.breakMinutes || "0");
  if (
    !Number.isFinite(start.getTime()) ||
    !Number.isFinite(end.getTime()) ||
    end <= start ||
    !Number.isFinite(pause) ||
    pause < 0 ||
    pause * 60000 > end.getTime() - start.getTime() ||
    (values.notes || "").length > 1000
  )
    throw new Error("Invalid time entry");
  return {
    workerId,
    startedAt: start.toISOString(),
    endedAt: end.toISOString(),
    breakMinutes: pause,
    notes: values.notes || null,
  };
}
export function workerPayload(values: Record<string, string>) {
  if (!values.displayName?.trim()) throw new Error("Name required");
  const rate = values.defaultHourlyRate?.trim();
  if (rate && (!/^\d+(\.\d+)?$/.test(rate) || !Number.isFinite(Number(rate))))
    throw new Error("Invalid rate");
  if (values.currency && !/^[A-Z]{3}$/.test(values.currency))
    throw new Error("Invalid currency");
  if ((values.notes || "").length > 1000) throw new Error("Notes too long");
  return {
    displayName: values.displayName.trim(),
    roleTag: values.roleTag || null,
    externalId: values.externalId || null,
    alias: values.alias || null,
    notes: values.notes || null,
    defaultHourlyRate: rate ? Number(rate) : null,
    currency: values.currency || null,
    operationalRole: z
      .enum(["worker", "supervisor"])
      .parse(values.operationalRole),
    status: z.enum(["active", "archived"]).parse(values.status),
  };
}

const previewSchema = z.object({
  ok: z.boolean(),
  worker: z.object({ id: z.string() }),
  month: z.string(),
  timeZone: z.string().optional(),
  warnings: z.array(z.string()),
  invalidRowCount: z.number().int().nonnegative(),
  entries: z.array(
    z.object({
      rowNumber: z.number(),
      date: z.string(),
      startTime: z.string(),
      endTime: z.string(),
      startedAt: z.string().nullish(),
      endedAt: z.string().nullish(),
      breakMinutes: z.number().nonnegative(),
      notes: z.string().nullish(),
      issues: z.array(z.string()),
    }),
  ),
});
export function parseHoursImport(
  data: unknown,
  workerId: string,
  month: string,
) {
  const parsed = previewSchema.parse(data);
  if (parsed.worker.id !== workerId || parsed.month !== month)
    throw new Error("Import scope mismatch");
  return parsed;
}
