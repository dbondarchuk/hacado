import type { SortOption } from "@hacado/types/database";
import type { DateRange } from "@hacado/types/general";

export const DEFAULT_SEARCH_LIMIT = 20;
export const MAX_SEARCH_LIMIT = 50;
export const MAX_APPOINTMENT_SEARCH_LIMIT = 100;

export function parseLimit(
  args: Record<string, unknown>,
  options?: { defaultLimit?: number; maxLimit?: number },
): number {
  const defaultLimit = options?.defaultLimit ?? DEFAULT_SEARCH_LIMIT;
  const maxLimit = options?.maxLimit ?? MAX_SEARCH_LIMIT;
  const raw = Number(args.limit);

  if (!Number.isFinite(raw)) return defaultLimit;

  return Math.min(maxLimit, Math.max(1, Math.floor(raw)));
}

export function parseOffset(args: Record<string, unknown>): number {
  const raw = Number(args.offset);

  if (!Number.isFinite(raw) || raw < 0) return 0;

  return Math.floor(raw);
}

export function parseIsoDate(value: unknown): Date | undefined {
  if (typeof value !== "string" || !value.trim()) return undefined;

  const parsed = new Date(value.trim());

  if (Number.isNaN(parsed.getTime())) return undefined;

  return parsed;
}

export function parseDateRange(
  args: Record<string, unknown>,
): DateRange | undefined {
  const start = parseIsoDate(args.start);
  const end = parseIsoDate(args.end);

  if (!start && !end) return undefined;

  return { start, end };
}

export function parseSort(
  args: Record<string, unknown>,
  allowedIds: readonly string[],
  fallback: SortOption,
): SortOption[] {
  const sortBy = typeof args.sortBy === "string" ? args.sortBy.trim() : "";

  if (!sortBy || !allowedIds.includes(sortBy)) {
    return [fallback];
  }

  return [
    {
      id: sortBy,
      desc: args.sortDesc === true || args.sortDesc === "true",
    },
  ];
}

export function parseStringList(value: unknown): string[] {
  if (typeof value === "string" && value.trim()) {
    return [value.trim()];
  }

  if (!Array.isArray(value)) return [];

  return value
    .filter((item): item is string => typeof item === "string")
    .map((item) => item.trim())
    .filter(Boolean);
}

export function paginationMeta(input: {
  total: number;
  limit: number;
  offset: number;
  itemCount: number;
}) {
  const nextOffset = input.offset + input.itemCount;
  const hasMore = nextOffset < input.total;

  return {
    total: input.total,
    limit: input.limit,
    offset: input.offset,
    hasMore,
    nextOffset: hasMore ? nextOffset : null,
  };
}

export function paginationHint(hasMore: boolean): string | undefined {
  if (!hasMore) return undefined;

  return "More results available. Call again with offset=nextOffset (keep the same filters/sort) to page.";
}

export const SEARCH_LIST_SCHEMA_PROPERTIES = {
  limit: {
    type: "number",
    description: `Page size (default ${DEFAULT_SEARCH_LIMIT}, max ${MAX_SEARCH_LIMIT}).`,
  },
  offset: {
    type: "number",
    description: "Skip this many results for pagination (default 0).",
  },
  sortBy: {
    type: "string",
    description: "Sort field id (tool-specific allowed values).",
  },
  sortDesc: {
    type: "boolean",
    description: "When true, sort descending. Default depends on the tool.",
  },
} as const;

export const DATE_RANGE_SCHEMA_PROPERTIES = {
  start: {
    type: "string",
    description: "Optional ISO start datetime for the date range filter.",
  },
  end: {
    type: "string",
    description: "Optional ISO end datetime for the date range filter.",
  },
} as const;
