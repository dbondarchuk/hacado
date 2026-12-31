export type DateOrder = "auto" | "dmy" | "mdy" | "ymd";

const MONTHS: Record<string, number> = {
  jan: 1,
  january: 1,
  feb: 2,
  february: 2,
  mar: 3,
  march: 3,
  apr: 4,
  april: 4,
  may: 5,
  jun: 6,
  june: 6,
  jul: 7,
  july: 7,
  aug: 8,
  august: 8,
  sep: 9,
  sept: 9,
  september: 9,
  oct: 10,
  october: 10,
  nov: 11,
  november: 11,
  dec: 12,
  december: 12,
};

const SKIP_TOKENS = new Set([
  "am",
  "pm",
  "gmt",
  "utc",
  "z",
  "mon",
  "tue",
  "tues",
  "wed",
  "thu",
  "thur",
  "thurs",
  "fri",
  "sat",
  "sun",
  "monday",
  "tuesday",
  "wednesday",
  "thursday",
  "friday",
  "saturday",
  "sunday",
]);

function toIso(year: number, month: number, day: number): string | null {
  if (
    year < 1000 ||
    year > 9999 ||
    month < 1 ||
    month > 12 ||
    day < 1 ||
    day > 31
  ) {
    return null;
  }

  const date = new Date(Date.UTC(year, month - 1, day));
  if (
    date.getUTCFullYear() !== year ||
    date.getUTCMonth() !== month - 1 ||
    date.getUTCDate() !== day
  ) {
    return null;
  }

  return `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}

/** Drop a trailing time so CSV date-times import as calendar dates. */
export function stripTimeFromDateValue(value: string): string {
  const trimmed = value.trim();
  if (/^\d{4}-\d{2}-\d{2}[Tt]/.test(trimmed)) {
    return trimmed.slice(0, 10);
  }

  const withTime = trimmed.match(
    /^(.*?)\s+\d{1,2}:\d{2}(?::\d{2}(?:\.\d+)?)?(?:\s*(?:Z|[+-]\d{2}:?\d{2}))?(?:\s*[AaPp]\.?[Mm]\.?)?$/i,
  );

  if (withTime) return withTime[1].trim();

  return trimmed;
}

function parseCompact(digits: string, order: DateOrder): string | null {
  const yearFirst = Number(digits.slice(0, 4));
  const looksLikeYear = yearFirst >= 1900 && yearFirst <= 2100;
  if (order === "ymd" || (order === "auto" && looksLikeYear)) {
    return toIso(
      yearFirst,
      Number(digits.slice(4, 6)),
      Number(digits.slice(6, 8)),
    );
  }

  if (order === "dmy") {
    return toIso(
      Number(digits.slice(4, 8)),
      Number(digits.slice(2, 4)),
      Number(digits.slice(0, 2)),
    );
  }

  if (order === "mdy") {
    return toIso(
      Number(digits.slice(4, 8)),
      Number(digits.slice(0, 2)),
      Number(digits.slice(2, 4)),
    );
  }

  return null;
}

function parseNumeric(value: string, order: DateOrder): string | null {
  if (/^\d{8}$/.test(value)) {
    return parseCompact(value, order);
  }

  const match = /^(\d{1,4})[\/\.\-](\d{1,2})[\/\.\-](\d{1,4})$/.exec(value);
  if (!match) return null;

  const [, first, middle, last] = match;
  if (first.length === 4 && last.length <= 2) {
    return toIso(Number(first), Number(middle), Number(last));
  }

  if (last.length !== 4 || first.length > 2) return null;

  const year = Number(last);
  const a = Number(first);
  const b = Number(middle);
  if (order === "ymd") return null;

  if (order === "auto" && a <= 12 && b <= 12 && a !== b) return null;

  const dayFirst = order === "dmy" || (order === "auto" && a > 12);
  return toIso(year, dayFirst ? b : a, dayFirst ? a : b);
}

function parseNamed(value: string): string | null {
  const tokens = value.split(/[^\p{L}\p{N}]+/u).filter(Boolean);
  let year: number | undefined;
  let month: number | undefined;
  const numbers: number[] = [];

  for (const token of tokens) {
    const key = token.toLowerCase();
    if (SKIP_TOKENS.has(key)) continue;

    const monthNum = MONTHS[key];
    if (monthNum) {
      if (month) return null;

      month = monthNum;
      continue;
    }

    if (/^\d{4}$/.test(token)) {
      if (year) return null;

      year = Number(token);
      continue;
    }

    if (/^\d{1,2}$/.test(token)) {
      numbers.push(Number(token));
      continue;
    }

    return null;
  }

  if (!year || !month || numbers.length !== 1) return null;

  return toIso(year, month, numbers[0]);
}

/** Parse numeric and named dates without silently guessing an ambiguous day/month order. */
export function parseCustomerBirthDate(
  value: string,
  order: DateOrder,
): string | null {
  const dateText = stripTimeFromDateValue(value);
  if (!dateText) return null;

  return parseNumeric(dateText, order) ?? parseNamed(dateText);
}

export function formatCustomerBirthDate(iso: string, locale?: string): string {
  return new Intl.DateTimeFormat(locale, {
    dateStyle: "medium",
    timeZone: "UTC",
  }).format(new Date(`${iso}T00:00:00Z`));
}
