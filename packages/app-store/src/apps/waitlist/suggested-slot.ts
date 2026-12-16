import type { Availability, GetAppointmentsQuery } from "@hacado/types/booking";
import type { Query, WithTotal } from "@hacado/types/database";
import {
  APPOINTMENT_PROXIMITY_MS,
  DEFAULT_SUGGESTED_SLOT_COUNT,
  selectSuggestedSlots,
  type AppointmentProximity,
} from "@hacado/utils/suggested-slots";
import { DateTime } from "luxon";
import {
  availabilityFetchRange,
  waitlistDurationMinutes,
  waitlistEntryMatchesSlot,
} from "../customer-waitlist-notifications/slot-match";
import type { WaitlistEntry } from "./models";

const MAX_SUGGESTED_SLOTS = DEFAULT_SUGGESTED_SLOT_COUNT;
type BookingAvailability = {
  getAppointments: (
    query: Query & GetAppointmentsQuery,
  ) => Promise<WithTotal<AppointmentProximity["appointments"][number]>>;
  getAvailability: (
    duration: number,
    memberId: string,
    options?: { from?: Date; to?: Date },
  ) => Promise<Availability>;
};

function entryAvailabilityRange(
  entry: Pick<WaitlistEntry, "asSoonAsPossible" | "dates">,
  timeZone: string,
): { from?: Date; to?: Date } | undefined {
  if (entry.asSoonAsPossible || !entry.dates?.length) {
    return undefined;
  }

  const sorted = [...entry.dates].sort((a, b) => a.date.localeCompare(b.date));
  const first = sorted[0]?.date;
  const last = sorted[sorted.length - 1]?.date;

  if (!first || !last) {
    return undefined;
  }

  const windowStart = DateTime.fromISO(first, { zone: timeZone })
    .startOf("day")
    .toUTC()
    .toJSDate();

  const windowEnd = DateTime.fromISO(last, { zone: timeZone })
    .endOf("day")
    .toUTC()
    .toJSDate();

  return availabilityFetchRange(windowStart, windowEnd, timeZone);
}

function mergeRanges(
  ranges: Array<{ from?: Date; to?: Date } | undefined>,
): { from?: Date; to?: Date } | undefined {
  let fromMs: number | undefined;
  let toMs: number | undefined;
  let hasBounded = false;

  for (const range of ranges) {
    if (!range?.from && !range?.to) {
      return undefined;
    }

    hasBounded = true;

    if (range.from) {
      fromMs =
        fromMs == null
          ? range.from.getTime()
          : Math.min(fromMs, range.from.getTime());
    }

    if (range.to) {
      toMs =
        toMs == null ? range.to.getTime() : Math.max(toMs, range.to.getTime());
    }
  }

  if (!hasBounded) {
    return undefined;
  }

  return {
    from: fromMs != null ? new Date(fromMs) : undefined,
    to: toMs != null ? new Date(toMs) : undefined,
  };
}

export function findMatchingSlots(
  entry: Pick<WaitlistEntry, "asSoonAsPossible" | "dates">,
  slots: Date[],
  timeZone: string,
  limit = MAX_SUGGESTED_SLOTS,
  proximity?: AppointmentProximity,
): Date[] {
  if (limit <= 0) {
    return [];
  }

  const matches = [
    ...new Map(slots.map((slot) => [slot.getTime(), slot])).values(),
  ]
    .filter(
      (slot) =>
        Number.isFinite(slot.getTime()) &&
        waitlistEntryMatchesSlot(entry, slot, timeZone),
    )
    .sort((a, b) => a.getTime() - b.getTime());

  return selectSuggestedSlots(matches, timeZone, limit, proximity);
}

export async function suggestSlotsForWaitlistEntries(
  entries: WaitlistEntry[],
  bookingService: BookingAvailability,
  timeZone: string,
): Promise<Map<string, Date[]>> {
  const suggestions = new Map<string, Date[]>();
  const groups = new Map<
    string,
    {
      memberId: string;
      duration: number;
      entries: WaitlistEntry[];
      ranges: Array<{ from?: Date; to?: Date } | undefined>;
    }
  >();

  for (const entry of entries) {
    const duration = waitlistDurationMinutes(entry, entry.service?.duration);

    if (duration == null || !entry.memberId) {
      continue;
    }

    const key = `${entry.memberId}:${duration}`;
    const group = groups.get(key) ?? {
      memberId: entry.memberId,
      duration,
      entries: [],
      ranges: [],
    };

    group.entries.push(entry);
    group.ranges.push(entryAvailabilityRange(entry, timeZone));
    groups.set(key, group);
  }

  await Promise.all(
    [...groups.values()].map(async (group) => {
      const range = mergeRanges(group.ranges);
      const slots = await bookingService.getAvailability(
        group.duration,
        group.memberId,
        range,
      );

      if (!slots.length) return;

      let earliest = Infinity;
      let latest = -Infinity;
      for (const slot of slots) {
        earliest = Math.min(earliest, slot.getTime());
        latest = Math.max(latest, slot.getTime());
      }

      const { items: appointments } = await bookingService.getAppointments({
        memberId: group.memberId,
        status: ["pending", "confirmed"],
        endRange: {
          start: DateTime.fromMillis(earliest, { zone: timeZone })
            .startOf("day")
            .toJSDate(),
        },
        range: {
          end: DateTime.fromMillis(
            latest + group.duration * 60_000 + APPOINTMENT_PROXIMITY_MS,
            { zone: timeZone },
          )
            .endOf("day")
            .toJSDate(),
        },
      });

      for (const entry of group.entries) {
        const matches = findMatchingSlots(
          entry,
          slots,
          timeZone,
          MAX_SUGGESTED_SLOTS,
          {
            duration: group.duration,
            appointments,
          },
        );

        if (matches.length > 0) {
          suggestions.set(entry._id, matches);
        }
      }
    }),
  );

  return suggestions;
}
