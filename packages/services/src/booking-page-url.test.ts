import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { findBookingPageUrl } from "./booking-page-url";

describe("findBookingPageUrl", () => {
  it("prefers the book page when it contains a booking block", () => {
    const pages = [
      { slug: "appointments", content: [{ type: "BookingSimple" }] },
      { slug: "book", content: { children: [{ type: "BookingModern" }] } },
    ];

    assert.equal(
      findBookingPageUrl("https://example.com/", pages),
      "https://example.com/book",
    );
  });

  it("uses a static page containing a booking block", () => {
    const pages = [
      { slug: "book", content: [{ type: "Text" }] },
      { slug: "[service]", content: [{ type: "BookingModern" }] },
      { slug: "appointments", content: [{ type: "BookingSimple" }] },
    ];

    assert.equal(
      findBookingPageUrl("https://example.com", pages),
      "https://example.com/appointments",
    );

    assert.equal(findBookingPageUrl("https://example.com", []), undefined);
  });

  it("ignores booking pages scheduled for future publication", () => {
    const pages = [
      {
        slug: "book",
        content: [{ type: "BookingModern" }],
        publishDate: new Date("2999-01-01"),
      },
      {
        slug: "appointments",
        content: [{ type: "BookingSimple" }],
        publishDate: new Date("2020-01-01"),
      },
    ];

    assert.equal(
      findBookingPageUrl("https://example.com", pages),
      "https://example.com/appointments",
    );

    assert.equal(
      findBookingPageUrl("https://example.com", pages.slice(0, 1)),
      undefined,
    );
  });
});
