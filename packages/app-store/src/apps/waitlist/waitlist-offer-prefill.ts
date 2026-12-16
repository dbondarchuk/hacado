import type {
  DateTime,
  HourNumbers,
  MinuteNumbers,
} from "@hacado/types/booking";
import { DEFAULT_SUGGESTED_SLOT_COUNT } from "@hacado/utils/suggested-slots";
import { DateTime as LuxonDateTime } from "luxon";

export function waitlistOfferAppointmentHref(
  entryId: string,
  slot: string,
  slots: string[],
): string {
  const params = new URLSearchParams({
    id: entryId,
    slot,
    suggested: JSON.stringify(slots.slice(0, DEFAULT_SUGGESTED_SLOT_COUNT)),
  });

  return `/dashboard/waitlist/appointment/new?${params}`;
}

/** Only carry a small, valid list of timezone-qualified offers from a URL. */
export function parseWaitlistSuggestedSlots(raw: string | null): string[] {
  if (!raw || raw.length > 1000) return [];

  try {
    const values: unknown = JSON.parse(raw);
    if (!Array.isArray(values)) return [];

    const unique = new Set<string>();
    for (const value of values.slice(0, DEFAULT_SUGGESTED_SLOT_COUNT * 2)) {
      if (
        typeof value !== "string" ||
        !/^\d{4}-\d\d-\d\dT.*(?:Z|[+-]\d\d:\d\d)$/i.test(value)
      ) {
        continue;
      }

      const timestamp = Date.parse(value);
      if (Number.isFinite(timestamp)) {
        unique.add(new Date(timestamp).toISOString());
      }

      if (unique.size >= DEFAULT_SUGGESTED_SLOT_COUNT) break;
    }

    return [...unique];
  } catch {
    return [];
  }
}

export function waitlistPreferredSuggestions(
  entry: {
    memberId?: string;
    duration?: number;
    service: { duration?: number };
  },
  raw: string | null,
) {
  const slots = parseWaitlistSuggestedSlots(raw);
  const duration = entry.duration ?? entry.service.duration;
  if (
    !entry.memberId ||
    !duration ||
    !Number.isInteger(duration) ||
    duration < 1 ||
    !slots.length
  ) {
    return undefined;
  }

  return { slots, duration, memberId: entry.memberId };
}

/** Client `fetchWithJson` revives ISO strings to `Date`; the offer API may return either. */
export function waitlistOfferSlotToDateTime(
  slot: string | Date,
  timeZone: string,
): DateTime {
  const utc = offerSlotToUtc(slot);
  const dt = utc.setZone(timeZone);
  return {
    date: new Date(dt.year, dt.month - 1, dt.day),
    time: {
      hour: dt.hour as HourNumbers,
      minute: dt.minute as MinuteNumbers,
    },
    timeZone,
  };
}

function offerSlotToUtc(slot: string | Date): LuxonDateTime {
  return slot instanceof Date
    ? LuxonDateTime.fromJSDate(slot, { zone: "utc" })
    : LuxonDateTime.fromISO(slot, { zone: "utc" });
}

/** True when `availability` still contains the offered start (unix-second match). */
export function isWaitlistOfferSlotAvailable(
  availability: Date[],
  slot: string | Date,
): boolean {
  const slotSec = Math.floor(offerSlotToUtc(slot).toMillis() / 1000);
  return availability.some(
    (start) => Math.floor(start.getTime() / 1000) === slotSec,
  );
}
