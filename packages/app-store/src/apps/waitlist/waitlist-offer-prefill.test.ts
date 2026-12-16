import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  isWaitlistOfferSlotAvailable,
  parseWaitlistSuggestedSlots,
  waitlistOfferAppointmentHref,
  waitlistOfferSlotToDateTime,
  waitlistPreferredSuggestions,
} from "./waitlist-offer-prefill";

describe("waitlist suggested appointment prefill", () => {
  it("carries the selected slot and all offers in their original order", () => {
    const slots = [
      "2030-01-01T10:00:00.000Z",
      "2030-01-01T12:00:00.000Z",
      "2030-01-02T10:00:00.000Z",
      "2030-01-03T10:00:00.000Z",
    ];

    const url = new URL(
      waitlistOfferAppointmentHref("entry", slots[1]!, slots),
      "https://example.com",
    );

    assert.equal(url.searchParams.get("id"), "entry");
    assert.equal(url.searchParams.get("slot"), slots[1]);
    assert.deepEqual(
      parseWaitlistSuggestedSlots(url.searchParams.get("suggested")),
      slots,
    );

    assert.deepEqual(
      waitlistPreferredSuggestions(
        { memberId: "staff", duration: 90, service: { duration: 60 } },
        url.searchParams.get("suggested"),
      ),
      { slots, duration: 90, memberId: "staff" },
    );

    assert.deepEqual(
      waitlistPreferredSuggestions(
        { memberId: "staff", service: { duration: 60 } },
        url.searchParams.get("suggested"),
      ),
      { slots, duration: 60, memberId: "staff" },
    );

    assert.equal(
      waitlistPreferredSuggestions(
        { service: { duration: 60 } },
        url.searchParams.get("suggested"),
      ),
      undefined,
    );
  });

  it("rejects malformed values, deduplicates timestamps, and limits input", () => {
    assert.deepEqual(parseWaitlistSuggestedSlots("broken"), []);
    assert.deepEqual(
      parseWaitlistSuggestedSlots(
        JSON.stringify([
          "2030-01-01T10:00:00Z",
          "2030-01-01T05:00:00-05:00",
          "invalid",
          "2030-01-02T10:00:00Z",
        ]),
      ),
      ["2030-01-01T10:00:00.000Z", "2030-01-02T10:00:00.000Z"],
    );
  });
});

describe("waitlistOfferSlotToDateTime", () => {
  const iso = "2026-08-27T15:30:00.000Z";
  const timeZone = "Europe/Kyiv";

  it("parses an ISO string into org-zone wall time", () => {
    const result = waitlistOfferSlotToDateTime(iso, timeZone);
    assert.equal(result.timeZone, timeZone);
    assert.equal(result.time.hour, 18);
    assert.equal(result.time.minute, 30);
    assert.equal(result.date.getFullYear(), 2026);
    assert.equal(result.date.getMonth(), 7);
    assert.equal(result.date.getDate(), 27);
  });

  it("parses a revived Date the same as the ISO string", () => {
    const fromDate = waitlistOfferSlotToDateTime(new Date(iso), timeZone);
    const fromIso = waitlistOfferSlotToDateTime(iso, timeZone);
    assert.deepEqual(fromDate.time, fromIso.time);
    assert.equal(fromDate.date.getTime(), fromIso.date.getTime());
  });
});

describe("isWaitlistOfferSlotAvailable", () => {
  const iso = "2026-08-27T15:30:00.000Z";

  it("is true when the offered start is in availability", () => {
    assert.equal(
      isWaitlistOfferSlotAvailable(
        [new Date("2026-08-27T12:00:00.000Z"), new Date(iso)],
        iso,
      ),
      true,
    );
  });

  it("is false when the offered start is gone", () => {
    assert.equal(
      isWaitlistOfferSlotAvailable([new Date("2026-08-27T12:00:00.000Z")], iso),
      false,
    );
  });
});
