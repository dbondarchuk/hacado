import type { ProcessCriticalGrantRequirement } from "@hacado/types/apps";

/**
 * Require `app-url-change` only when the next URL differs from the stored one
 * (including first set: empty → value). Same URL updates skip the gate.
 */
export function requireAppUrlChangeGrant(input: {
  appId: string;
  previousUrl: string | null | undefined;
  nextUrl: string | null | undefined;
}): ProcessCriticalGrantRequirement | null {
  const previous = (input.previousUrl ?? "").trim();
  const next = (input.nextUrl ?? "").trim();

  if (!next || previous === next) {
    return null;
  }

  return {
    action: "app-url-change",
    resourceId: input.appId,
  };
}

/** Read a string field from a process body or nested `{ data: ... }` payload. */
export function readProcessStringField(
  body: unknown,
  field: string,
): string | undefined {
  if (!body || typeof body !== "object") {
    return undefined;
  }

  const record = body as Record<string, unknown>;
  const direct = record[field];

  if (typeof direct === "string") {
    return direct;
  }

  const nested = record.data;

  if (nested && typeof nested === "object") {
    const value = (nested as Record<string, unknown>)[field];

    if (typeof value === "string") {
      return value;
    }
  }

  return undefined;
}
