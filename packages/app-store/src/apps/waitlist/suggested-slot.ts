import type {
  Appointment,
  Availability,
  GetAppointmentsQuery,
} from "@hacado/types/booking";
import type { Query, WithTotal } from "@hacado/types/database";
import { DateTime } from "luxon";
import {
  availabilityFetchRange,
  hourBandForHour,
  waitlistDurationMinutes,
  waitlistEntryMatchesSlot,
} from "../customer-waitlist-notifications/slot-match";
import type { WaitlistEntry } from "./models";

const MAX_SUGGESTED_SLOTS = 3;
const PREFERRED_SLOT_SPACING_MS = 90 * 60_000;
const SLOT_VARIETY_WINDOW_MS = 48 * 60 * 60_000;
const APPOINTMENT_PROXIMITY_MS = 30 * 60_000;

type AppointmentProximity = {
  duration: number;
  appointments: Pick<Appointment, "dateTime" | "endAt">[];
};

function appointmentGap(slot: Date, context?: AppointmentProximity): number {
  if (!context) return Infinity;

  const start = slot.getTime();
  const end = start + context.duration * 60_000;
  let closest = Infinity;

  for (const appointment of context.appointments) {
    const appointmentStart = appointment.dateTime.getTime();
    const appointmentEnd = appointment.endAt.getTime();
    const gap =
      appointmentEnd <= start
        ? start - appointmentEnd
        : appointmentStart >= end
          ? appointmentStart - end
          : Infinity;

    if (gap <= APPOINTMENT_PROXIMITY_MS) closest = Math.min(closest, gap);
  }

  return closest;
}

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

  const first = matches[0];

  if (!first) {
    return [];
  }

  const groupForSlot = (slot: Date) => {
    const local = DateTime.fromJSDate(slot, { zone: timeZone });
    return `${local.toISODate()}:${hourBandForHour(local.hour)}`;
  };

  const selected: Date[] = [];
  const representedGroups = new Set<string>();
  const nearby = matches
    .filter(
      (slot) => slot.getTime() <= first.getTime() + SLOT_VARIETY_WINDOW_MS,
    )
    .map((slot) => {
      const day = DateTime.fromJSDate(slot, { zone: timeZone }).startOf("day");
      const dayEnd = day.plus({ days: 1 }).toMillis();
      const busyDay =
        proximity?.appointments.some(
          (appointment) =>
            appointment.dateTime.getTime() < dayEnd &&
            appointment.endAt.getTime() > day.toMillis(),
        ) ?? false;

      return {
        slot,
        group: groupForSlot(slot),
        gap: appointmentGap(slot, proximity),
        busyDay: Number(busyDay),
      };
    });

  while (selected.length < limit && nearby.length > 0) {
    let bestIndex = 0;
    let bestScore = -1;
    let bestGap = Infinity;
    let bestBusyDay = -1;

    for (const [index, candidate] of nearby.entries()) {
      const distance = Math.min(
        ...selected.map((slot) =>
          Math.abs(slot.getTime() - candidate.slot.getTime()),
        ),
      );

      const spacing = selected.length
        ? Math.min(1, distance / PREFERRED_SLOT_SPACING_MS)
        : 0;

      // Prefer a new local day/time period with adequate spacing. When all
      // remaining slots are close together, keep the best separation available.
      const score =
        spacing +
        (spacing === 1 && !representedGroups.has(candidate.group) ? 1 : 0);

      // Fill already busy local days first, then minimize gaps around existing
      // appointments. Variety and chronological order resolve remaining ties.
      if (
        candidate.busyDay > bestBusyDay ||
        (candidate.busyDay === bestBusyDay &&
          (candidate.gap < bestGap ||
            (candidate.gap === bestGap && score > bestScore)))
      ) {
        bestBusyDay = candidate.busyDay;
        bestScore = score;
        bestGap = candidate.gap;
        bestIndex = index;
      }
    }

    const candidate = nearby.splice(bestIndex, 1)[0]!;
    selected.push(candidate.slot);
    representedGroups.add(candidate.group);
  }

  // Only reach farther into the future when nearby matches cannot fill the offers.
  if (selected.length < limit) {
    selected.push(
      ...matches
        .filter(
          (slot) => slot.getTime() > first.getTime() + SLOT_VARIETY_WINDOW_MS,
        )
        .slice(0, limit - selected.length),
    );
  }

  return selected.sort((a, b) => a.getTime() - b.getTime());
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
