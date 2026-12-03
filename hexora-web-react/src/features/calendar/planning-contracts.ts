import { z } from "zod";
const payload = z
  .object({
    groupId: z.string().optional(),
    title: z.string(),
    startDate: z.string().datetime({ offset: true }),
    endDate: z.string().datetime({ offset: true }),
  })
  .passthrough();
const preview = z
  .object({
    title: z.string().optional(),
    clientName: z.string().nullish(),
    serviceName: z.string().nullish(),
    startDate: z.string().nullish(),
    endDate: z.string().nullish(),
    allDay: z.boolean().optional(),
    completionRequirements: z
      .object({
        requirePhotos: z.boolean().optional(),
        minPhotos: z.number().optional(),
        requireBeforeAfterPhotos: z.boolean().optional(),
      })
      .optional(),
    description: z.string().nullish(),
    localization: z.string().nullish(),
    teamNames: z.array(z.string()).optional(),
    assumptions: z.array(z.string()).optional(),
    clarificationQuestion: z.string().optional(),
    eventPayload: z.record(z.string(), z.unknown()).nullish(),
  })
  .passthrough();
const item = z
  .object({
    status: z.string(),
    canCreate: z.boolean().optional(),
    preview: preview.optional(),
  })
  .passthrough();
export const routeSchema = z
  .object({
    status: z.string(),
    revision: z.number().int(),
    geometry: z.array(z.tuple([z.number(), z.number()])).optional(),
    stops: z
      .array(
        z.object({
          clientId: z.string(),
          clientName: z.string(),
          coordinates: z.tuple([z.number(), z.number()]),
        }),
      )
      .optional(),
    legs: z
      .array(
        z
          .object({ durationSeconds: z.number(), distanceMeters: z.number() })
          .passthrough(),
      )
      .optional(),
    conflicts: z.array(z.unknown()).optional(),
  })
  .passthrough();
export const planningSchema = z.object({
  message: z.string(),
  eventAssistant: item
    .extend({
      items: z.array(item).optional(),
      requestHistory: z.array(z.string()).optional(),
      proposedClientIds: z.array(z.string()).optional(),
      routeProposal: routeSchema.optional(),
    })
    .optional(),
});
export type Plan = z.infer<typeof planningSchema>;
export function checkedPayload(value: unknown, groupId: string) {
  const result = payload.parse(value);
  if (result.groupId && result.groupId !== groupId)
    throw new Error("Business scope mismatch");
  if (Date.parse(result.endDate) <= Date.parse(result.startDate))
    throw new Error("Invalid event range");
  return result;
}

export type PlanningContext = "calendar" | "map";
export const planningKey = (scope: string, date: string, context: PlanningContext = "calendar") =>
  ["business", scope, context === "map" ? "mapPlanning" : "calendarPlanning", date];
export type PlanningTurn = { role: "user" | "assistant"; content: string };
export type PlanningSession = { plan: Plan; applied: number[]; uncertain: boolean; request: string; turns?: PlanningTurn[] };
export const emptyPlanningSession = (): PlanningSession => ({ plan: {message:""}, applied:[], uncertain:false, request:"", turns:[] });
export function planningMessage(message: string, date: string, context: PlanningContext, location?: {id:string;name:string;label?:string|null}) {
  const selected = location ? ` Selected map client: ${location.name} (ID: ${location.id})${location.label ? `, location: ${location.label}` : ""}. This is context only; use other clients when requested.` : "";
  return `${context === "map" ? "Map" : "Calendar"} context: selected date ${date}. Use this date only when the request does not specify another date.${selected} Request: ${message.trim()}`;
}
