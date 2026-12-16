import { DateTime } from "luxon";
import assert from "node:assert/strict";
import { test } from "node:test";
import { getAvailableTimeSlotsWithPriority } from "./utils";

test("uses the business date regardless of the process time zone", () => {
  for (const timeZone of ["America/Toronto", "Asia/Tokyo"]) {
    const businessDay = DateTime.fromISO("2026-12-19", { zone: timeZone });
    const start = businessDay.startOf("day");
    const end = businessDay.endOf("day");
    const schedule = {
      "2026-12-19": [{ start: "09:00", end: "17:00" }],
    };

    const find = (zone: string) =>
      getAvailableTimeSlotsWithPriority({
        start: start.setZone(zone),
        end: end.setZone(zone),
        duration: 120,
        events: [],
        schedule,
        configuration: { timeZone, slotStart: "every-hour" },
      }).map((slot) => slot.startAt.toISOString());

    const businessSlots = find(timeZone);
    assert.equal(businessSlots.length, 7);
    assert.deepEqual(find("UTC"), businessSlots);
    assert.deepEqual(find("America/Los_Angeles"), businessSlots);
  }
});
