import type { Appointment } from "@hacado/types/booking";
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import type { WaitlistEntry } from "./models";
import {
  findMatchingSlots,
  suggestSlotsForWaitlistEntries,
} from "./suggested-slot";

const asap = { asSoonAsPossible: true } as const;

function slot(time: string, date = "2026-12-16") {
  return new Date(`${date}T${time}:00.000Z`);
}

describe("findMatchingSlots", () => {
  it("prefers a start immediately after an appointment among equally varied offers", () => {
    assert.deepEqual(
      findMatchingSlots(
        asap,
        [slot("09:00"), slot("12:00"), slot("12:15"), slot("14:00")],
        "UTC",
        3,
        {
          duration: 30,
          appointments: [{ dateTime: slot("11:00"), endAt: slot("12:15") }],
        },
      ),
      [slot("09:00"), slot("12:15"), slot("14:00")],
    );
  });

  it("uses the proposed booking's end when preferring a slot before an appointment", () => {
    const available = [slot("09:00"), slot("12:00"), slot("12:30")];
    const appointments = [{ dateTime: slot("13:00"), endAt: slot("14:00") }];
    assert.deepEqual(
      findMatchingSlots(asap, available, "UTC", 2, {
        duration: 30,
        appointments,
      }),
      [slot("12:00"), slot("12:30")],
    );

    assert.deepEqual(
      findMatchingSlots(asap, available, "UTC", 2, {
        duration: 60,
        appointments,
      }),
      [slot("09:00"), slot("12:00")],
    );
  });

  it("does not use appointments more than 30 minutes away to rank offers", () => {
    assert.deepEqual(
      findMatchingSlots(
        asap,
        [slot("09:00"), slot("12:00"), slot("12:30")],
        "UTC",
        2,
        {
          duration: 30,
          appointments: [{ dateTime: slot("14:00"), endAt: slot("15:00") }],
        },
      ),
      [slot("09:00"), slot("12:00")],
    );
  });

  it("prioritizes filling appointment gaps over spacing and the earliest offer", () => {
    assert.deepEqual(
      findMatchingSlots(
        asap,
        [slot("09:00"), slot("09:15"), slot("12:00")],
        "UTC",
        2,
        {
          duration: 30,
          appointments: [{ dateTime: slot("09:45"), endAt: slot("10:45") }],
        },
      ),
      [slot("09:00"), slot("09:15")],
    );
  });

  it("favors an already busy day over opening an earlier empty day", () => {
    assert.deepEqual(
      findMatchingSlots(
        asap,
        [
          slot("09:00"),
          slot("12:00"),
          slot("09:00", "2026-12-17"),
          slot("10:30", "2026-12-17"),
        ],
        "UTC",
        2,
        {
          duration: 30,
          appointments: [
            {
              dateTime: slot("15:00", "2026-12-17"),
              endAt: slot("16:00", "2026-12-17"),
            },
          ],
        },
      ),
      [slot("09:00", "2026-12-17"), slot("10:30", "2026-12-17")],
    );
  });

  it("uses organization-local busy days across UTC midnight", () => {
    assert.deepEqual(
      findMatchingSlots(
        asap,
        [slot("14:00"), slot("14:00", "2026-12-17")],
        "America/Toronto",
        1,
        {
          duration: 30,
          appointments: [
            {
              dateTime: slot("01:00", "2026-12-18"),
              endAt: slot("02:00", "2026-12-18"),
            },
          ],
        },
      ),
      [slot("14:00", "2026-12-17")],
    );
  });

  it("spreads dense availability while preserving the earliest start", () => {
    const start = slot("09:00").getTime();
    const available = Array.from(
      { length: 13 },
      (_, index) => new Date(start + index * 15 * 60_000),
    );

    assert.deepEqual(findMatchingSlots(asap, available, "UTC", 3), [
      slot("09:00"),
      slot("10:30"),
      slot("12:00"),
    ]);
  });

  it("offers another time period and a nearby day instead of adjacent starts", () => {
    const available = [
      slot("09:00"),
      slot("09:15"),
      slot("14:00"),
      slot("10:00", "2026-12-17"),
    ];

    assert.deepEqual(findMatchingSlots(asap, available, "UTC", 3), [
      slot("09:00"),
      slot("14:00"),
      slot("10:00", "2026-12-17"),
    ]);
  });

  it("keeps adequate spacing across time-period boundaries", () => {
    const available = ["11:45", "12:00", "13:15", "14:45"].map((time) =>
      slot(time),
    );

    assert.deepEqual(findMatchingSlots(asap, available, "UTC", 3), [
      slot("11:45"),
      slot("13:15"),
      slot("14:45"),
    ]);
  });

  it("uses the organization timezone to diversify time periods", () => {
    const available = ["14:00", "15:30", "16:00", "17:00", "21:00"].map(
      (time) => slot(time),
    );

    // Toronto: 9 AM, 10:30 AM, 11 AM, noon, 4 PM.
    assert.deepEqual(findMatchingSlots(asap, available, "America/Toronto", 3), [
      slot("14:00"),
      slot("17:00"),
      slot("21:00"),
    ]);
  });

  it("respects requested local dates and time periods before choosing variety", () => {
    const entry = {
      asSoonAsPossible: false,
      dates: [{ date: "2026-12-16", time: ["morning"] }],
    } satisfies Pick<WaitlistEntry, "asSoonAsPossible" | "dates">;

    const available = [
      slot("14:00"),
      slot("15:30"),
      slot("17:00"),
      slot("14:00", "2026-12-17"),
    ];

    assert.deepEqual(findMatchingSlots(entry, available, "America/Toronto"), [
      slot("14:00"),
      slot("15:30"),
    ]);
  });

  it("uses local day boundaries when diversifying across midnight UTC", () => {
    const available = [
      slot("23:00"),
      slot("00:30", "2026-12-17"),
      slot("05:00", "2026-12-17"),
    ];

    // Toronto: 6 PM, 7:30 PM, then midnight on the next local day.
    assert.deepEqual(findMatchingSlots(asap, available, "America/Toronto", 2), [
      slot("23:00"),
      slot("05:00", "2026-12-17"),
    ]);
  });

  it("uses the best available separation when 90-minute spacing is impossible", () => {
    const available = ["09:00", "09:15", "09:30", "10:00"].map((time) =>
      slot(time),
    );

    assert.deepEqual(findMatchingSlots(asap, available, "UTC", 3), [
      slot("09:00"),
      slot("09:30"),
      slot("10:00"),
    ]);
  });

  it("keeps all consecutive starts when those are the only options", () => {
    const available = ["09:00", "09:15", "09:30"].map((time) => slot(time));

    assert.deepEqual(findMatchingSlots(asap, available, "UTC"), available);
  });

  it("does not skip nearby starts just for variety a week later", () => {
    const nearby = ["09:00", "09:15", "09:30"].map((time) => slot(time));
    const available = [...nearby, slot("14:00", "2026-12-23")];

    assert.deepEqual(findMatchingSlots(asap, available, "UTC", 3), nearby);
  });

  it("anchors the 48-hour variety window to the earliest match", () => {
    const available = [
      slot("09:00"),
      slot("09:15"),
      slot("09:30"),
      slot("09:00", "2026-12-18"),
      slot("09:01", "2026-12-18"),
    ];

    assert.deepEqual(findMatchingSlots(asap, available, "UTC", 3), [
      slot("09:00"),
      slot("09:30"),
      slot("09:00", "2026-12-18"),
    ]);

    assert.deepEqual(
      findMatchingSlots(
        asap,
        available.filter((_, index) => index !== 3),
        "UTC",
        3,
      ),
      [slot("09:00"), slot("09:15"), slot("09:30")],
    );
  });

  it("uses later matches to fill remaining offers when nearby availability is sparse", () => {
    const available = [
      slot("09:00"),
      slot("09:15"),
      slot("10:00", "2026-12-23"),
      slot("11:30", "2026-12-23"),
    ];

    assert.deepEqual(findMatchingSlots(asap, available, "UTC"), available);
  });

  it("deduplicates and sorts starts without changing the input", () => {
    const available = [slot("12:00"), slot("09:00"), slot("09:00")];
    const original = [...available];

    assert.deepEqual(findMatchingSlots(asap, available, "UTC"), [
      slot("09:00"),
      slot("12:00"),
    ]);

    assert.deepEqual(available, original);
  });

  it("handles empty availability, no matches, invalid dates, and offer limits", () => {
    const available = [slot("09:00"), slot("09:15"), slot("12:00")];

    assert.deepEqual(findMatchingSlots(asap, [], "UTC"), []);
    assert.deepEqual(findMatchingSlots(asap, [new Date(NaN)], "UTC"), []);
    assert.deepEqual(
      findMatchingSlots(
        { asSoonAsPossible: false, dates: [] },
        available,
        "UTC",
      ),
      [],
    );

    assert.deepEqual(findMatchingSlots(asap, available, "UTC", 0), []);
    assert.deepEqual(findMatchingSlots(asap, available, "UTC", 1), [
      slot("09:00"),
    ]);

    assert.deepEqual(findMatchingSlots(asap, available, "UTC", 2), [
      slot("09:00"),
      slot("12:00"),
    ]);
  });
});

describe("suggestSlotsForWaitlistEntries", () => {
  it("shares availability loading while diversifying each entry's matches", async () => {
    const entries = ["first", "second"].map(
      (_id) =>
        ({
          _id,
          memberId: "member",
          duration: 30,
          asSoonAsPossible: true,
        }) as WaitlistEntry,
    );

    let availabilityCalls = 0;
    let appointmentCalls = 0;
    const suggestions = await suggestSlotsForWaitlistEntries(
      entries,
      {
        getAppointments: async (query) => {
          appointmentCalls++;
          assert.equal(query.memberId, "member");
          assert.deepEqual(query.status, ["pending", "confirmed"]);
          assert.deepEqual(query.endRange, { start: slot("00:00") });
          assert.deepEqual(query.range, {
            end: new Date("2026-12-16T23:59:59.999Z"),
          });

          return {
            items: [
              { dateTime: slot("11:00"), endAt: slot("12:00") } as Appointment,
            ],
            total: 1,
          };
        },
        getAvailability: async (duration, memberId) => {
          availabilityCalls++;
          assert.equal(duration, 30);
          assert.equal(memberId, "member");
          return ["09:00", "09:15", "10:30", "12:00"].map((time) => slot(time));
        },
      },
      "UTC",
    );

    assert.equal(availabilityCalls, 1);
    assert.equal(appointmentCalls, 1);
    for (const entry of entries) {
      assert.deepEqual(suggestions.get(entry._id), [
        slot("09:00"),
        slot("09:15"),
        slot("10:30"),
        slot("12:00"),
      ]);
    }
  });
});
