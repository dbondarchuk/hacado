import type { BrandConfiguration } from "@hacado/types/configuration/brand";
import type { GeneralConfiguration } from "@hacado/types/configuration/general";
import type {
  DaySchedule,
  Schedule,
  ScheduleConfiguration,
  ScheduleWeekDay,
} from "@hacado/types/configuration/schedule";
import {
  formatPostalAddress,
  formatPostalStreetAddress,
  normalizePostalAddress,
  parseTime,
  type PostalAddress,
} from "@hacado/types/utils";
import { stripMarkdown } from "@hacado/utils/markdown";
import { DateTime } from "luxon";
import { GBP_DESCRIPTION_MAX_LENGTH } from "../const";
import type { GbpCategory, ListingDiffRow, ListingField } from "../models";

export const GBP_DAY_OF_WEEK = [
  "",
  "MONDAY",
  "TUESDAY",
  "WEDNESDAY",
  "THURSDAY",
  "FRIDAY",
  "SATURDAY",
  "SUNDAY",
] as const;

export type GoogleDayOfWeek = (typeof GBP_DAY_OF_WEEK)[number];

export type GoogleTimeOfDay = {
  hours?: number;
  minutes?: number;
};

export type GoogleDate = {
  year?: number;
  month?: number;
  day?: number;
};

export type GoogleTimePeriod = {
  openDay?: GoogleDayOfWeek;
  closeDay?: GoogleDayOfWeek;
  openTime?: GoogleTimeOfDay;
  closeTime?: GoogleTimeOfDay;
};

export type GoogleBusinessHours = {
  periods?: GoogleTimePeriod[];
};

export type GoogleSpecialHourPeriod = {
  startDate?: GoogleDate;
  endDate?: GoogleDate;
  openTime?: GoogleTimeOfDay;
  closeTime?: GoogleTimeOfDay;
  closed?: boolean;
};

export type GoogleSpecialHours = {
  specialHourPeriods?: GoogleSpecialHourPeriod[];
};

export type GooglePostalAddress = {
  regionCode?: string;
  languageCode?: string;
  postalCode?: string;
  administrativeArea?: string;
  locality?: string;
  addressLines?: string[];
};

export type GoogleLocation = {
  name?: string;
  title?: string;
  phoneNumbers?: { primaryPhone?: string };
  storefrontAddress?: GooglePostalAddress;
  websiteUri?: string;
  regularHours?: GoogleBusinessHours;
  specialHours?: GoogleSpecialHours;
  categories?: {
    primaryCategory?: { name?: string; displayName?: string };
    additionalCategories?: { name?: string; displayName?: string }[];
  };
  profile?: { description?: string };
  metadata?: { mapsUri?: string; placeId?: string };
};

export const GOOGLE_WRITE_REVIEW_URL =
  "https://search.google.com/local/writereview";

export const DEMO_GOOGLE_PLACE_ID = "ChIJ-hacado-demo-place";

export function googleWriteReviewUrl(
  placeId: string | undefined,
): string | undefined {
  const id = placeId?.trim();
  if (!id) return undefined;

  return `${GOOGLE_WRITE_REVIEW_URL}?placeid=${encodeURIComponent(id)}`;
}

export function googleReviewLinkArguments(
  data: { placeId?: string } | undefined,
  options?: { demo?: boolean },
): { reviewLink?: string } {
  const reviewLink =
    googleWriteReviewUrl(data?.placeId) ??
    (options?.demo ? googleWriteReviewUrl(DEMO_GOOGLE_PLACE_ID) : undefined);

  return reviewLink ? { reviewLink } : {};
}

const WEEKDAY_FROM_GOOGLE: Record<string, ScheduleWeekDay> = {
  MONDAY: 1,
  TUESDAY: 2,
  WEDNESDAY: 3,
  THURSDAY: 4,
  FRIDAY: 5,
  SATURDAY: 6,
  SUNDAY: 7,
};

export function googleDayToWeekDay(
  day: string | undefined,
): ScheduleWeekDay | undefined {
  if (!day) return undefined;

  return WEEKDAY_FROM_GOOGLE[day];
}

export function weekDayToGoogleDay(weekDay: number): GoogleDayOfWeek {
  return GBP_DAY_OF_WEEK[weekDay] ?? "DAY_OF_WEEK_UNSPECIFIED";
}

function padTime(value: number | undefined): string {
  return String(value ?? 0).padStart(2, "0");
}

export function googleTimeToHacado(time: GoogleTimeOfDay | undefined): string {
  if (!time) return "00:00";

  const hours = time.hours === 24 ? 0 : (time.hours ?? 0);
  return `${padTime(hours)}:${padTime(time.minutes)}`;
}

export function hacadoTimeToGoogle(time: string): GoogleTimeOfDay {
  const parsed = parseTime(time);
  if (parsed.hour === 0 && parsed.minute === 0) {
    return { hours: 0, minutes: 0 };
  }

  return { hours: parsed.hour, minutes: parsed.minute };
}

export function googleDateToIso(
  date: GoogleDate | undefined,
): string | undefined {
  if (!date?.year || !date.month || !date.day) return undefined;

  return (
    DateTime.fromObject({
      year: date.year,
      month: date.month,
      day: date.day,
    }).toISODate() ?? undefined
  );
}

export function isoToGoogleDate(iso: string): GoogleDate {
  const date = DateTime.fromISO(iso, { zone: "utc" });
  return { year: date.year, month: date.month, day: date.day };
}

export function sanitizeGbpDescription(
  value: string | undefined | null,
): string {
  if (!value) return "";

  const stripped = stripMarkdown(value)
    .replace(/https?:\/\/\S+/gi, "")
    .replace(/www\.\S+/gi, "")
    .replace(/\s+/g, " ")
    .trim();

  return stripped.slice(0, GBP_DESCRIPTION_MAX_LENGTH);
}

export function postalAddressToStorefront(
  address: PostalAddress | null | undefined,
  countryFallback?: string | null,
): GooglePostalAddress | undefined {
  const normalized = normalizePostalAddress(address, countryFallback as any);
  if (!normalized) return undefined;

  const lines = [normalized.streetAddress, normalized.addressLine2].filter(
    (line): line is string => !!line,
  );

  return {
    regionCode: normalized.addressCountry ?? countryFallback ?? undefined,
    postalCode: normalized.postalCode,
    administrativeArea: normalized.addressRegion,
    locality: normalized.addressLocality,
    addressLines: lines.length ? lines : undefined,
  };
}

export function storefrontToPostalAddress(
  address: GooglePostalAddress | undefined,
): PostalAddress | undefined {
  if (!address) return undefined;

  const [streetAddress, addressLine2] = address.addressLines ?? [];
  return normalizePostalAddress({
    streetAddress,
    addressLine2,
    addressLocality: address.locality,
    addressRegion: address.administrativeArea,
    postalCode: address.postalCode,
    addressCountry: address.regionCode,
  });
}

export function scheduleToRegularHours(
  schedule: Schedule | undefined,
): GoogleBusinessHours {
  const periods: GoogleTimePeriod[] = [];

  for (const day of schedule ?? []) {
    const openDay = weekDayToGoogleDay(day.weekDay);
    for (const shift of day.shifts ?? []) {
      const overnight = shift.end <= shift.start;
      const closeWeekDay = overnight
        ? (((day.weekDay % 7) + 1) as ScheduleWeekDay)
        : day.weekDay;

      periods.push({
        openDay,
        closeDay: weekDayToGoogleDay(closeWeekDay),
        openTime: hacadoTimeToGoogle(shift.start),
        closeTime:
          shift.end === "00:00" || shift.end === "24:00"
            ? { hours: 24, minutes: 0 }
            : hacadoTimeToGoogle(shift.end),
      });
    }
  }

  return { periods };
}

export function regularHoursToSchedule(
  hours: GoogleBusinessHours | undefined,
): Schedule {
  const byDay = new Map<ScheduleWeekDay, DaySchedule>();
  for (let weekDay = 1; weekDay <= 7; weekDay += 1) {
    byDay.set(weekDay as ScheduleWeekDay, []);
  }

  for (const period of hours?.periods ?? []) {
    const weekDay = googleDayToWeekDay(period.openDay);
    if (!weekDay) continue;

    const start = googleTimeToHacado(period.openTime);
    const endRaw = googleTimeToHacado(period.closeTime);
    const end =
      period.closeTime?.hours === 24
        ? "23:59"
        : endRaw === "00:00"
          ? "23:59"
          : endRaw;

    byDay.get(weekDay)?.push({ start, end });
  }

  return [...byDay.entries()].map(([weekDay, shifts]) => ({
    weekDay,
    shifts,
  }));
}

function shiftsKey(shifts: DaySchedule | undefined): string {
  return (shifts ?? [])
    .map((shift) => `${shift.start}-${shift.end}`)
    .sort()
    .join("|");
}

export function defaultShiftsForWeekDay(
  schedule: Schedule | undefined,
  weekDay: ScheduleWeekDay,
): DaySchedule {
  return schedule?.find((day) => day.weekDay === weekDay)?.shifts ?? [];
}

export function specialHoursFromResolvedDays(args: {
  dates: { date: string; weekDay: ScheduleWeekDay }[];
  defaultSchedule: Schedule | undefined;
  resolved: Record<string, { shifts: DaySchedule; source: string }>;
}): GoogleSpecialHours {
  const specialHourPeriods: GoogleSpecialHourPeriod[] = [];

  for (const { date, weekDay } of args.dates) {
    const resolved = args.resolved[date];
    if (!resolved) continue;
    if (resolved.source === "default" || resolved.source === "member") continue;

    const defaultKey = shiftsKey(
      defaultShiftsForWeekDay(args.defaultSchedule, weekDay),
    );

    const resolvedKey = shiftsKey(resolved.shifts);
    if (resolved.source !== "holiday" && resolvedKey === defaultKey) continue;

    if (resolved.source === "holiday" || resolved.shifts.length === 0) {
      specialHourPeriods.push({
        startDate: isoToGoogleDate(date),
        closed: true,
      });

      continue;
    }

    for (const shift of resolved.shifts) {
      const overnight = shift.end <= shift.start;
      const endDate = overnight
        ? DateTime.fromISO(date, { zone: "utc" }).plus({ days: 1 }).toISODate()!
        : date;

      specialHourPeriods.push({
        startDate: isoToGoogleDate(date),
        endDate: overnight ? isoToGoogleDate(endDate) : undefined,
        openTime: hacadoTimeToGoogle(shift.start),
        closeTime:
          shift.end === "00:00" || shift.end === "24:00"
            ? { hours: 24, minutes: 0 }
            : hacadoTimeToGoogle(shift.end),
        closed: false,
      });
    }
  }

  return { specialHourPeriods };
}

export type ImportedSpecialDay = {
  date: string;
  weekDay: ScheduleWeekDay;
  closed: boolean;
  shifts: DaySchedule;
};

function eachIsoDate(start: string, end: string): string[] {
  const dates: string[] = [];
  let cursor = DateTime.fromISO(start, { zone: "utc" });
  const last = DateTime.fromISO(end, { zone: "utc" });
  if (!cursor.isValid || !last.isValid) return dates;

  while (cursor <= last) {
    dates.push(cursor.toISODate()!);
    cursor = cursor.plus({ days: 1 });
  }

  return dates;
}

function isOvernightSpecialPeriod(period: GoogleSpecialHourPeriod): boolean {
  if (period.closed) return false;

  const start = googleDateToIso(period.startDate);
  const end = googleDateToIso(period.endDate);
  if (!start || !end || start === end) {
    const open = googleTimeToHacado(period.openTime);
    const close =
      period.closeTime?.hours === 24
        ? "23:59"
        : googleTimeToHacado(period.closeTime);

    return close <= open;
  }

  const nextDay = DateTime.fromISO(start, { zone: "utc" })
    .plus({ days: 1 })
    .toISODate();

  if (end !== nextDay) return false;

  const open = googleTimeToHacado(period.openTime);
  const close =
    period.closeTime?.hours === 24
      ? "23:59"
      : googleTimeToHacado(period.closeTime);

  return close <= open;
}

export function specialHoursToImportedDays(
  hours: GoogleSpecialHours | undefined,
): ImportedSpecialDay[] {
  const byDate = new Map<string, ImportedSpecialDay>();

  const upsert = (date: string) => {
    const weekDay = DateTime.fromISO(date, { zone: "utc" })
      .weekday as ScheduleWeekDay;

    const existing = byDate.get(date) ?? {
      date,
      weekDay,
      closed: false,
      shifts: [],
    };

    byDate.set(date, existing);
    return existing;
  };

  for (const period of hours?.specialHourPeriods ?? []) {
    const start = googleDateToIso(period.startDate);
    if (!start) continue;

    const end = googleDateToIso(period.endDate) ?? start;
    const dates =
      period.closed || !isOvernightSpecialPeriod(period)
        ? eachIsoDate(start, end)
        : [start];

    for (const date of dates) {
      const existing = upsert(date);
      if (period.closed) {
        existing.closed = true;
        existing.shifts = [];
        continue;
      }

      if (existing.closed) continue;

      existing.shifts.push({
        start: googleTimeToHacado(period.openTime),
        end:
          period.closeTime?.hours === 24
            ? "23:59"
            : googleTimeToHacado(period.closeTime),
      });
    }
  }

  return [...byDate.values()].sort((a, b) => a.date.localeCompare(b.date));
}

export function formatCategoryList(
  categories: GbpCategory[] | undefined,
): string {
  return (categories ?? [])
    .map((category) => category.displayName || category.name)
    .filter(Boolean)
    .join(", ");
}

export function categoriesFromLocation(location: GoogleLocation): {
  primaryCategory?: GbpCategory;
  additionalCategories: GbpCategory[];
} {
  const primary = location.categories?.primaryCategory;
  return {
    primaryCategory: primary?.name
      ? { name: primary.name, displayName: primary.displayName }
      : undefined,
    additionalCategories: (location.categories?.additionalCategories ?? [])
      .filter((category) => category.name)
      .map((category) => ({
        name: category.name!,
        displayName: category.displayName,
      })),
  };
}

function formatGoogleClock(time: GoogleTimeOfDay | undefined): string {
  if (time?.hours === 24) return "24:00";

  return googleTimeToHacado(time);
}

function formatHours(hours: GoogleBusinessHours | undefined): string {
  return (hours?.periods ?? [])
    .map((period) => {
      const day = period.openDay ?? "";
      const closeDay =
        period.closeDay && period.closeDay !== period.openDay
          ? `${period.closeDay} `
          : "";

      return `${day} ${formatGoogleClock(period.openTime)}-${closeDay}${formatGoogleClock(period.closeTime)}`;
    })
    .join("; ");
}

function formatSpecialHours(hours: GoogleSpecialHours | undefined): string {
  return (hours?.specialHourPeriods ?? [])
    .map((period) => {
      const start = googleDateToIso(period.startDate) ?? "";
      const end = googleDateToIso(period.endDate);
      const date = end && end !== start ? `${start}/${end}` : start;
      if (period.closed) return `${date} closed`;

      return `${date} ${formatGoogleClock(period.openTime)}-${formatGoogleClock(period.closeTime)}`;
    })
    .join("; ");
}

export function buildListingDiff(args: {
  general: GeneralConfiguration;
  brand: BrandConfiguration;
  schedule: ScheduleConfiguration;
  websiteUrl: string;
  bookingUrl: string;
  categories: {
    primaryCategory?: GbpCategory;
    additionalCategories?: GbpCategory[];
  };
  specialHours: GoogleSpecialHours;
  location: GoogleLocation;
  appointmentUrl?: string;
  weeklyScheduleInstalled: boolean;
}): ListingDiffRow[] {
  const googleCategories = categoriesFromLocation(args.location);
  const rows: Array<{
    field: ListingField;
    hacado: string;
    google: string;
    blocked?: string;
  }> = [
    {
      field: "name",
      hacado: args.general.name ?? "",
      google: args.location.title ?? "",
    },
    {
      field: "phone",
      hacado: args.general.phone ?? "",
      google: args.location.phoneNumbers?.primaryPhone ?? "",
    },
    {
      field: "address",
      hacado: formatPostalAddress(args.general.address, args.general.country),
      google: formatPostalAddress(
        storefrontToPostalAddress(args.location.storefrontAddress),
      ),
    },
    {
      field: "description",
      hacado: sanitizeGbpDescription(args.brand.description),
      google: args.location.profile?.description ?? "",
    },
    {
      field: "website",
      hacado: args.websiteUrl,
      google: args.location.websiteUri ?? "",
    },
    {
      field: "appointmentUrl",
      hacado: args.bookingUrl,
      google: args.appointmentUrl ?? "",
    },
    {
      field: "categories",
      hacado: [
        args.categories.primaryCategory?.displayName ||
          args.categories.primaryCategory?.name,
        formatCategoryList(args.categories.additionalCategories),
      ]
        .filter(Boolean)
        .join(" · "),
      google: [
        googleCategories.primaryCategory?.displayName ||
          googleCategories.primaryCategory?.name,
        formatCategoryList(googleCategories.additionalCategories),
      ]
        .filter(Boolean)
        .join(" · "),
    },
    {
      field: "regularHours",
      hacado: formatHours(scheduleToRegularHours(args.schedule.schedule)),
      google: formatHours(args.location.regularHours),
    },
    {
      field: "specialHours",
      hacado: formatSpecialHours(args.specialHours),
      google: formatSpecialHours(args.location.specialHours),
      blocked: args.weeklyScheduleInstalled
        ? undefined
        : "weekly-schedule-required",
    },
  ];

  return rows.map((row) => ({
    ...row,
    same: row.hacado.trim() === row.google.trim(),
  }));
}

export function streetLine(address: PostalAddress | undefined): string {
  return formatPostalStreetAddress(address);
}
