import type { z } from "zod";

export function asString(value: unknown): string {
  return typeof value === "string" ? value.trim() : "";
}

export function stringIdList(value: unknown): string[] | undefined {
  if (!Array.isArray(value)) return undefined;

  const ids = value
    .map((entry) => asString(entry))
    .filter((entry): entry is string => Boolean(entry));

  return ids;
}

export function omitKeys(
  record: Record<string, unknown>,
  keys: Iterable<string>,
): Record<string, unknown> {
  const omit = new Set(keys);
  const next: Record<string, unknown> = {};

  for (const [key, value] of Object.entries(record)) {
    if (omit.has(key) || value === undefined) continue;

    next[key] = value;
  }

  return next;
}

const ENTITY_META_KEYS = [
  "action",
  "entityType",
  "catalogAction",
  "operation",
  "id",
  "addonId",
  "serviceId",
  "fieldId",
  "discountId",
  "packageId",
  "giftCardId",
  "customerPackageId",
  "serviceIds",
  "optionIds",
  "addonIds",
  "packageIds",
  "addServiceIds",
  "removeServiceIds",
  "code",
  "discountType",
  "_id",
  "organizationId",
  "updatedAt",
  "title",
  "summary",
] as const;

/** Strip proposal/routing/id keys before schema parse. */
export function omitCatalogRoutingKeys(
  record: Record<string, unknown>,
): Record<string, unknown> {
  return omitKeys(record, ENTITY_META_KEYS);
}

export function resolveEntityId(
  payload: Record<string, unknown>,
  keys: string[],
): string {
  for (const key of keys) {
    const value = asString(payload[key]);
    if (value) return value;
  }

  return "";
}

export function stripPersistedMeta<T extends Record<string, unknown>>(
  entity: T,
): Record<string, unknown> {
  const { _id, organizationId, updatedAt, ...rest } = entity;

  return rest;
}

export function mergePartialUpdate<TSchema extends z.ZodType>(
  existing: Record<string, unknown>,
  patch: Record<string, unknown>,
  schema: TSchema,
  invalidMessage: string,
): z.infer<TSchema> {
  const parsed = schema.safeParse({
    ...stripPersistedMeta(existing),
    ...patch,
  });

  if (!parsed.success) {
    throw new Error(invalidMessage);
  }

  return parsed.data;
}

export function parseCreate<TSchema extends z.ZodType>(
  body: Record<string, unknown>,
  schema: TSchema,
  invalidMessage: string,
): z.infer<TSchema> {
  const parsed = schema.safeParse(omitCatalogRoutingKeys(body));

  if (!parsed.success) {
    throw new Error(invalidMessage);
  }

  return parsed.data;
}
