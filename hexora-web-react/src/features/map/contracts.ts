import { z } from "zod";
export const locationSchema = z.object({
  id: z.string().min(1),
  name: z.string(),
  latitude: z.number().finite().min(-90).max(90),
  longitude: z.number().finite().min(-180).max(180),
  label: z.string().nullish(),
});
const record = (value: unknown): Record<string, unknown> =>
  value !== null && typeof value === "object" && !Array.isArray(value)
    ? value as Record<string, unknown>
    : {};
const numeric = (value: unknown) =>
  typeof value === "string" && value.trim() !== "" ? Number(value) : value;

// Match ClientServiceLocation and _locationItems in the Flutter client without
// inventing zero coordinates for missing or malformed locations.
const serviceLocationSchema = z.preprocess((value) => {
  const row = record(value);
  const client = record(row.client);
  const location = record(row.serviceLocation ?? row.location ?? client.serviceLocation ?? row);
  const id = row.clientId ?? client._id ?? client.id ?? row._id ?? row.id;
  return {
    id,
    name: row.clientName ?? client.name ?? row.name ?? id,
    latitude: numeric(location.latitude),
    longitude: numeric(location.longitude),
    label: location.label,
    isEnabled: location.isEnabled ?? true,
    radiusMeters: numeric(location.radiusMeters ?? 75),
  };
}, locationSchema.extend({
  isEnabled: z.boolean(),
  radiusMeters: z.number().finite(),
}));

function locationItems(value: unknown): unknown {
  if (Array.isArray(value)) return value;
  const envelope = record(value);
  for (const key of ["locations", "clients", "items", "data"]) {
    if (envelope[key] !== undefined) {
      const items = locationItems(envelope[key]);
      if (Array.isArray(items)) return items;
    }
  }
  return undefined;
}

export const locationsSchema = z.preprocess(
  locationItems,
  z.array(serviceLocationSchema),
).transform((locations) => ({
  clients: locations.filter((location) => location.isEnabled && location.radiusMeters > 0)
    .map(({ isEnabled: _enabled, radiusMeters: _radius, ...location }) => location),
}));
export type ClientLocation = z.infer<typeof locationSchema>;
export const tokenSchema = z.object({
  accessToken: z.string().min(1),
  clientId: z.string().min(1),
  expiresAt: z.string().refine((value) => Number.isFinite(Date.parse(value))),
});
