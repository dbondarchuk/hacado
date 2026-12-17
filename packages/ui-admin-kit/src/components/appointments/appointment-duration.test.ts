import type { AppointmentChoice } from "@hacado/types/booking";
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { appointmentSelectionDuration } from "./appointment-duration";

describe("appointment selection duration", () => {
  const first = {
    _id: "first",
    durationType: "fixed",
    duration: 60,
    staff: [{ memberId: "member", durationOverride: 45 }],
    addons: [
      {
        _id: "shared",
        duration: 15,
        staff: [{ memberId: "member", durationOverride: 20 }],
      },
      { _id: "extra", duration: 30 },
    ],
  } as unknown as AppointmentChoice;

  const second = {
    _id: "second",
    durationType: "fixed",
    duration: 120,
    addons: [{ _id: "shared", duration: 10 }],
  } as unknown as AppointmentChoice;

  it("recalculates when an add-on is added or removed", () => {
    assert.equal(appointmentSelectionDuration(first, [], "member"), 45);
    assert.equal(appointmentSelectionDuration(first, ["shared"], "member"), 65);
    assert.equal(
      appointmentSelectionDuration(first, ["shared", "extra"], "member"),
      95,
    );

    assert.equal(appointmentSelectionDuration(first, ["extra"], "member"), 75);
  });

  it("uses the new service and ignores add-ons unavailable on it", () => {
    assert.equal(
      appointmentSelectionDuration(second, ["shared", "extra"], "member"),
      130,
    );

    assert.equal(appointmentSelectionDuration(second, [], "member"), 120);
  });

  it("recalculates staff overrides when the member changes", () => {
    assert.equal(appointmentSelectionDuration(first, ["shared"], "other"), 75);
  });

  it("uses a flexible service's minimum duration with its selected add-ons", () => {
    const flexible = {
      ...second,
      durationType: "flexible",
      durationMin: 40,
    } as AppointmentChoice;

    assert.equal(
      appointmentSelectionDuration(flexible, ["shared"], "member"),
      50,
    );
  });
});
