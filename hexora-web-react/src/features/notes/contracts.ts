import { z } from "zod";
const person = z.object({ id: z.string().min(1), name: z.string().nullish() });
const note = z.object({
  id: z.string().min(1),
  groupId: z.string().min(1),
  title: z.string().min(1),
  details: z.string().nullish(),
  status: z.enum(["todo", "in_progress", "done"]),
  client: person.nullish(),
  assignees: z.array(person).default([]),
  dueDate: z.string().nullish(),
  createdAt: z.string().nullish(),
  updatedAt: z.string().nullish(),
  createdByUser: person.nullish(),
  updatedByUser: person.nullish(),
  changeHistory: z
    .array(
      z.object({
        reason: z.string().nullish(),
        changedAt: z.string().nullish(),
      }),
    )
    .default([]),
});
export type Note = z.infer<typeof note>;
export const statuses = ["todo", "in_progress", "done"] as const;
export function parseNotes(value: unknown, groupId: string) {
  const data = z
    .object({
      notes: z.array(note),
      columnLimits: z.object({
        todo: z.number().int().positive().nullable(),
        in_progress: z.number().int().positive().nullable(),
        done: z.number().int().positive().nullable(),
      }),
    })
    .parse(value);
  if (data.notes.some((item) => item.groupId !== groupId))
    throw new Error("Business scope mismatch");
  return data;
}
export function filterNotes(
  notes: z.infer<typeof note>[],
  search: string,
  status: string,
) {
  const needle = search.trim().toLocaleLowerCase();
  return notes.filter(
    (item) =>
      (status === "all" || item.status === status) &&
      [
        item.title,
        item.details,
        item.client?.name,
        ...item.assignees.map((person) => person.name),
      ]
        .join(" ")
        .toLocaleLowerCase()
        .includes(needle),
  );
}

export function notePayload(values: Record<string, string>, previous?: Note) {
  const title = values.title?.trim();
  if (!title) throw new Error("title");
  const status = z.enum(statuses).parse(values.status);
  const reason = values.reason?.trim();
  if (
    previous &&
    previous.status !== status &&
    (previous.status === "done" || status === "done") &&
    !reason
  )
    throw new Error("reason");
  return {
    title,
    details: values.details?.trim() ?? "",
    status,
    ...(reason ? { reason } : {}),
  };
}
export function noteLimits(values: Record<string, string>) {
  return Object.fromEntries(
    statuses.map((status) => {
      const text = values[status]?.trim() ?? "";
      const value = text === "" ? null : Number(text);
      if (value !== null && (!Number.isSafeInteger(value) || value <= 0))
        throw new Error("limits");
      return [status, value];
    }),
  ) as Record<Note["status"], number | null>;
}
export function parseNoteResult(value: unknown, groupId: string, id?: string) {
  const result = z
    .object({ note, warning: z.unknown().optional() })
    .parse(value);
  if (result.note.groupId !== groupId || (id && result.note.id !== id))
    throw new Error("Business scope mismatch");
  return result;
}
