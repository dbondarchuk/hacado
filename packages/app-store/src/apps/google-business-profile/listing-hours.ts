import { DateTime } from "luxon";

const GOOGLE_WEEKDAYS = [
  "MONDAY",
  "TUESDAY",
  "WEDNESDAY",
  "THURSDAY",
  "FRIDAY",
  "SATURDAY",
  "SUNDAY",
] as const;

export type HoursDisplayLine = {
  label: string;
  value: string;
};

const REGULAR_PERIOD = /^([A-Z]+) (\d{2}:\d{2})-(?:([A-Z]+) )?(\d{2}:\d{2})$/;

const SPECIAL_PERIOD =
  /^(\d{4}-\d{2}-\d{2})(?:\/(\d{4}-\d{2}-\d{2}))? (closed|\d{2}:\d{2}-\d{2}:\d{2})$/;

function weekdayIndex(day: string): number {
  return GOOGLE_WEEKDAYS.indexOf(day as (typeof GOOGLE_WEEKDAYS)[number]);
}

function weekdayLabel(index: number, locale: string): string {
  return DateTime.fromObject({
    weekday: (index + 1) as 1 | 2 | 3 | 4 | 5 | 6 | 7,
  })
    .setLocale(locale)
    .toFormat("ccc");
}

function formatClock(hhmm: string, locale: string): string {
  const [hourPart, minutePart] = hhmm.split(":");
  const hour = Number(hourPart) === 24 ? 0 : Number(hourPart);
  const minute = Number(minutePart);

  return DateTime.fromObject({ hour, minute }).setLocale(locale).toFormat("t");
}

function formatShift(
  start: string,
  end: string,
  locale: string,
  openDay?: string,
  closeDay?: string,
): string {
  const startLabel = formatClock(start, locale);
  const endLabel = formatClock(end, locale);

  if (closeDay && openDay && closeDay !== openDay) {
    const closeIndex = weekdayIndex(closeDay);
    if (closeIndex >= 0) {
      return `${startLabel} – ${weekdayLabel(closeIndex, locale)} ${endLabel}`;
    }
  }

  return `${startLabel} – ${endLabel}`;
}

function formatDate(date: DateTime, locale: string): string {
  return date.setLocale(locale).toLocaleString(DateTime.DATE_MED_WITH_WEEKDAY);
}

function formatDateRange(
  start: DateTime,
  end: DateTime,
  locale: string,
): string {
  if (start.hasSame(end, "day")) {
    return formatDate(start, locale);
  }

  const localizedStart = start.setLocale(locale);
  const localizedEnd = end.setLocale(locale);

  if (start.year === end.year && start.month === end.month) {
    return `${localizedStart.toFormat("LLL d")}–${localizedEnd.toFormat("d, yyyy")}`;
  }

  if (start.year === end.year) {
    return `${localizedStart.toFormat("LLL d")}–${localizedEnd.toFormat("LLL d, yyyy")}`;
  }

  return `${formatDate(start, locale)} – ${formatDate(end, locale)}`;
}

export function regularHoursDisplayLines(
  raw: string,
  locale: string,
  closedLabel: string,
): HoursDisplayLine[] {
  const trimmed = raw.trim();
  if (!trimmed) return [];

  const byDay: string[][] = GOOGLE_WEEKDAYS.map(() => []);
  let parsedAny = false;

  for (const part of trimmed.split("; ")) {
    const match = part.match(REGULAR_PERIOD);
    if (!match) continue;

    const [, openDay, start, closeDay, end] = match;
    const index = weekdayIndex(openDay!);
    if (index < 0) continue;

    parsedAny = true;
    byDay[index]!.push(formatShift(start!, end!, locale, openDay, closeDay));
  }

  if (!parsedAny) {
    return trimmed.split("; ").map((value) => ({ label: "", value }));
  }

  const keys = byDay.map((shifts) =>
    shifts.length > 0 ? shifts.join(", ") : closedLabel,
  );

  const lines: HoursDisplayLine[] = [];
  let index = 0;

  while (index < keys.length) {
    const value = keys[index]!;
    let end = index;

    while (end + 1 < keys.length && keys[end + 1] === value) {
      end += 1;
    }

    const label =
      index === end
        ? weekdayLabel(index, locale)
        : `${weekdayLabel(index, locale)}–${weekdayLabel(end, locale)}`;

    lines.push({ label, value });
    index = end + 1;
  }

  return lines;
}

export function specialHoursDisplayLines(
  raw: string,
  locale: string,
  closedLabel: string,
): HoursDisplayLine[] {
  const trimmed = raw.trim();
  if (!trimmed) return [];

  const items: { start: DateTime; end: DateTime; value: string }[] = [];

  for (const part of trimmed.split("; ")) {
    const match = part.match(SPECIAL_PERIOD);
    if (!match) continue;

    const [, startIso, endIso, hours] = match;
    const start = DateTime.fromISO(startIso!, { zone: "utc" });
    const end = DateTime.fromISO(endIso ?? startIso!, { zone: "utc" });
    if (!start.isValid || !end.isValid) continue;

    const value =
      hours === "closed"
        ? closedLabel
        : formatShift(hours!.slice(0, 5), hours!.slice(6), locale);

    items.push({ start, end: end < start ? start : end, value });
  }

  if (items.length === 0) {
    return trimmed.split("; ").map((value) => ({ label: "", value }));
  }

  items.sort((a, b) => a.start.toMillis() - b.start.toMillis());

  const expanded: { date: DateTime; value: string }[] = [];

  for (const item of items) {
    let date = item.start.startOf("day");
    const last = item.end.startOf("day");

    while (date <= last) {
      expanded.push({ date, value: item.value });
      date = date.plus({ days: 1 });
    }
  }

  const lines: HoursDisplayLine[] = [];
  let index = 0;

  while (index < expanded.length) {
    const current = expanded[index]!;
    let end = index;

    while (
      end + 1 < expanded.length &&
      expanded[end + 1]!.value === current.value &&
      expanded[end + 1]!.date.hasSame(
        expanded[end]!.date.plus({ days: 1 }),
        "day",
      )
    ) {
      end += 1;
    }

    lines.push({
      label: formatDateRange(current.date, expanded[end]!.date, locale),
      value: current.value,
    });

    index = end + 1;
  }

  return lines;
}
