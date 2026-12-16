import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { availablePreferredSlots } from "./suggested-slots";

describe("availablePreferredSlots", () => {
  const date = (hour: number) => new Date(Date.UTC(2030, 0, 1, hour));

  it("preserves preferred order while excluding unavailable and duplicate starts", () => {
    assert.deepEqual(
      availablePreferredSlots(
        [date(9), date(10), date(11)],
        [
          date(11).toISOString(),
          date(12).toISOString(),
          date(9).toISOString(),
          date(11).toISOString(),
        ],
      ),
      [date(11), date(9)],
    );
  });

  it("rejects invalid or unzoned input and matches equivalent offsets", () => {
    assert.deepEqual(
      availablePreferredSlots(
        [date(9)],
        ["bad", "2030-01-01T09:00:00", "2030-01-01T04:00:00-05:00"],
      ),
      [date(9)],
    );
  });

  it("matches offers at the same second and returns the actual available start", () => {
    const actual = new Date(date(9).getTime() + 250);
    assert.deepEqual(
      availablePreferredSlots([actual], [date(9).toISOString()]),
      [actual],
    );
  });
});
