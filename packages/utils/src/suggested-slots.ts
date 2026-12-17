import { DateTime } from "luxon";

export const DEFAULT_SUGGESTED_SLOT_COUNT = 4;
const PREFERRED_SLOT_SPACING_MS = 90 * 60_000;
export const SLOT_VARIETY_WINDOW_MS = 48 * 60 * 60_000;
export const APPOINTMENT_PROXIMITY_MS = 30 * 60_000;

/** Keep preferred starts only when they are in the current availability. */
export function availablePreferredSlots(
  available: readonly Date[],
  preferred: readonly string[],
  limit = DEFAULT_SUGGESTED_SLOT_COUNT,
): Date[] {
  const byTime = new Map(
    available.map((slot) => [Math.floor(slot.getTime() / 1000), slot]),
  );

  const selected = new Map<number, Date>();
  for (const value of preferred) {
    if (selected.size >= limit) break;
    if (
      value.length > 100 ||
      !/^\d{4}-\d\d-\d\dT.*(?:Z|[+-]\d\d:\d\d)$/i.test(value)
    ) {
      continue;
    }

    const time = Math.floor(Date.parse(value) / 1000);
    const match = byTime.get(time);
    if (match && !selected.has(time)) selected.set(time, match);
  }

  return [...selected.values()];
}

export type AppointmentProximity = {
  duration: number;
  appointments: { dateTime: Date; endAt: Date }[];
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

export function selectSuggestedSlots(
  matches: Date[],
  timeZone: string,
  limit: number,
  proximity?: AppointmentProximity,
): Date[] {
  const first = matches[0];

  if (!first) {
    return [];
  }

  const groupForSlot = (slot: Date) => {
    const local = DateTime.fromJSDate(slot, { zone: timeZone });
    return `${local.toISODate()}:${local.hour < 12 ? "morning" : local.hour < 16 ? "afternoon" : "evening"}`;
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
