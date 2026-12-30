import type { InsightSettings, Occasion } from "@hacado/types/avo-insights";
import Holidays from "date-holidays";
import { DateTime } from "luxon";

const fixed = [
  ["new-year", "New Year's Day", "01-01"],
  ["valentine", "Valentine's Day", "02-14"],
  ["halloween", "Halloween", "10-31"],
  ["christmas", "Christmas", "12-25"],
] as const;

export function normalizeRegion(
  country: string,
  input?: string,
): string | undefined {
  if (!input?.trim()) return;

  const states = new Holidays().getStates(country) || {};
  const value = input
    .trim()
    .toLowerCase()
    .replace(new RegExp(`^${country.toLowerCase()}-`), "")
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "");

  return Object.entries(states).find(
    ([code, name]) =>
      code.toLowerCase() === value ||
      name
        .toLowerCase()
        .normalize("NFD")
        .replace(/\p{Diacritic}/gu, "") === value,
  )?.[0];
}

function nthWeekday(
  year: number,
  month: number,
  weekday: number,
  n: number,
): string {
  const start = DateTime.utc(year, month, 1);
  return start
    .plus({ days: ((weekday - start.weekday + 7) % 7) + (n - 1) * 7 })
    .toISODate()!;
}

export function regionalOccasionOptions(
  country: string,
  input?: string,
  year = new Date().getUTCFullYear(),
) {
  const region = normalizeRegion(country, input);
  if (!region) return [];

  const national = new Set(
    new Holidays(country).getHolidays(year).map((h) => h.rule),
  );

  return new Holidays(country, region)
    .getHolidays(year)
    .filter(
      (h) => h.type === "public" && !h.substitute && !national.has(h.rule),
    )
    .map((h) => ({ id: `regional:${h.rule}`, name: h.name }));
}

/** Campaign dates use the occasion itself, never an observed substitute day. */
export function upcomingOccasions(input: {
  country: string;
  region?: string;
  timeZone: string;
  now: Date;
  settings: InsightSettings;
}): Occasion[] {
  if (!["US", "CA"].includes(input.country)) return [];

  const today = DateTime.fromJSDate(input.now, {
    zone: input.timeZone,
  }).startOf("day");

  const region = normalizeRegion(input.country, input.region);
  const result: Occasion[] = [];
  for (const year of [today.year, today.year + 1]) {
    const entries = fixed.map(([id, name, md]) => ({
      id,
      name,
      date: `${year}-${md}`,
    })) as Array<{ id: string; name: string; date: string }>;

    entries.push(
      {
        id: "mothers-day",
        name: "Mother's Day",
        date: nthWeekday(year, 5, 7, 2),
      },
      {
        id: "fathers-day",
        name: "Father's Day",
        date: nthWeekday(year, 6, 7, 3),
      },
      {
        id: "national-day",
        name: input.country === "US" ? "Independence Day" : "Canada Day",
        date: `${year}-${input.country === "US" ? "07-04" : "07-01"}`,
      },
      {
        id: "thanksgiving",
        name: "Thanksgiving",
        date:
          input.country === "US"
            ? nthWeekday(year, 11, 4, 4)
            : nthWeekday(year, 10, 1, 2),
      },
    );

    if (region) {
      const calendar = new Holidays(input.country, region);
      for (const holiday of calendar.getHolidays(year)) {
        const id = `regional:${holiday.rule}`;
        if (
          !holiday.substitute &&
          input.settings.insights.seasonal.regionalOccasions.includes(id)
        ) {
          entries.push({
            id,
            name: holiday.name,
            date: holiday.date.slice(0, 10),
          });
        }
      }
    }

    for (const entry of entries) {
      const days = DateTime.fromISO(entry.date, { zone: input.timeZone }).diff(
        today,
        "days",
      ).days;

      if (
        days < 0 ||
        days > input.settings.insights.seasonal.leadDays ||
        input.settings.insights.seasonal.disabledOccasions.includes(entry.id)
      ) {
        continue;
      }

      if (
        result.some(
          (value) => value.date === entry.date && value.name === entry.name,
        )
      ) {
        continue;
      }

      result.push({
        ...entry,
        country: input.country,
        ...(entry.id.startsWith("regional:") ? { region } : {}),
      });
    }
  }

  return result.sort((a, b) => a.date.localeCompare(b.date));
}
