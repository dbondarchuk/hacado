import assert from "node:assert/strict";
import { test } from "node:test";
import {
  gbpCategoriesCacheKey,
  mergeGbpCategories,
  parseGbpCategoriesCache,
} from "./categories-cache";
import {
  DEMO_GOOGLE_PLACE_ID,
  googleReviewLinkArguments,
  googleWriteReviewUrl,
  postalAddressToStorefront,
  regularHoursToSchedule,
  sanitizeGbpDescription,
  scheduleToRegularHours,
  specialHoursFromResolvedDays,
  specialHoursToImportedDays,
  storefrontToPostalAddress,
} from "./mapping";

test("builds a Google write-a-review URL from a place id", () => {
  assert.equal(
    googleWriteReviewUrl("ChIJ abc"),
    "https://search.google.com/local/writereview?placeid=ChIJ%20abc",
  );

  assert.equal(googleWriteReviewUrl("  "), undefined);
  assert.deepEqual(googleReviewLinkArguments({ placeId: "ChIJ123" }), {
    reviewLink: "https://search.google.com/local/writereview?placeid=ChIJ123",
  });

  assert.deepEqual(googleReviewLinkArguments({}, { demo: true }), {
    reviewLink: googleWriteReviewUrl(DEMO_GOOGLE_PLACE_ID),
  });

  assert.deepEqual(googleReviewLinkArguments({}), {});
});

test("maps weekday hours including overnight closeDay", () => {
  const hours = scheduleToRegularHours([
    { weekDay: 1, shifts: [{ start: "09:00", end: "17:00" }] },
    { weekDay: 5, shifts: [{ start: "22:00", end: "02:00" }] },
  ]);

  assert.equal(hours.periods?.[0]?.openDay, "MONDAY");
  assert.equal(hours.periods?.[1]?.openDay, "FRIDAY");
  assert.equal(hours.periods?.[1]?.closeDay, "SATURDAY");
});

test("round-trips regular hours into a 7-day schedule", () => {
  const schedule = regularHoursToSchedule({
    periods: [
      {
        openDay: "TUESDAY",
        closeDay: "TUESDAY",
        openTime: { hours: 10 },
        closeTime: { hours: 18, minutes: 30 },
      },
    ],
  });

  assert.deepEqual(schedule.find((day) => day.weekDay === 2)?.shifts, [
    { start: "10:00", end: "18:30" },
  ]);

  assert.equal(schedule.length, 7);
});

test("maps PostalAddress to Google storefrontAddress and back", () => {
  const storefront = postalAddressToStorefront(
    {
      streetAddress: "12 Main St",
      addressLine2: "Suite 4",
      addressLocality: "Austin",
      addressRegion: "TX",
      postalCode: "78701",
      addressCountry: "US",
    },
    "US",
  );

  assert.deepEqual(storefront?.addressLines, ["12 Main St", "Suite 4"]);
  assert.equal(
    storefrontToPostalAddress(storefront)?.addressLocality,
    "Austin",
  );
});

test("strips links from a Google business description", () => {
  assert.equal(
    sanitizeGbpDescription("Visit **us** at https://example.com today"),
    "Visit us at today",
  );
});

test("emits closed special hours for company holidays", () => {
  const special = specialHoursFromResolvedDays({
    dates: [{ date: "2026-12-25", weekDay: 5 }],
    defaultSchedule: [
      { weekDay: 5, shifts: [{ start: "09:00", end: "17:00" }] },
    ],
    resolved: {
      "2026-12-25": { shifts: [], source: "holiday" },
    },
  });

  assert.equal(special.specialHourPeriods?.[0]?.closed, true);
  assert.equal(special.specialHourPeriods?.[0]?.startDate?.day, 25);
});

test("imports Google special hours into dated company exceptions", () => {
  const days = specialHoursToImportedDays({
    specialHourPeriods: [
      { startDate: { year: 2026, month: 12, day: 25 }, closed: true },
      {
        startDate: { year: 2026, month: 12, day: 26 },
        openTime: { hours: 11 },
        closeTime: { hours: 15 },
      },
    ],
  });

  assert.equal(days[0]?.closed, true);
  assert.deepEqual(days[1]?.shifts, [{ start: "11:00", end: "15:00" }]);
});

test("expands a closed Google date range into one imported day each", () => {
  const days = specialHoursToImportedDays({
    specialHourPeriods: [
      {
        startDate: { year: 2026, month: 12, day: 24 },
        endDate: { year: 2026, month: 12, day: 26 },
        closed: true,
      },
    ],
  });

  assert.deepEqual(
    days.map((day) => day.date),
    ["2026-12-24", "2026-12-25", "2026-12-26"],
  );

  assert.equal(
    days.every((day) => day.closed),
    true,
  );
});

test("maps a company week exception onto dated special hours", () => {
  const special = specialHoursFromResolvedDays({
    dates: [
      { date: "2026-12-21", weekDay: 1 },
      { date: "2026-12-22", weekDay: 2 },
    ],
    defaultSchedule: [
      { weekDay: 1, shifts: [{ start: "09:00", end: "17:00" }] },
      { weekDay: 2, shifts: [{ start: "09:00", end: "17:00" }] },
    ],
    resolved: {
      "2026-12-21": {
        shifts: [{ start: "11:00", end: "15:00" }],
        source: "company",
      },
    },
  });

  assert.equal(special.specialHourPeriods?.length, 1);
  assert.equal(special.specialHourPeriods?.[0]?.startDate?.day, 21);
  assert.equal(special.specialHourPeriods?.[0]?.openTime?.hours, 11);
});

test("expands recurring company exceptions across the look-ahead dates", () => {
  const special = specialHoursFromResolvedDays({
    dates: [
      { date: "2026-12-25", weekDay: 5 },
      { date: "2027-01-01", weekDay: 5 },
    ],
    defaultSchedule: [
      { weekDay: 5, shifts: [{ start: "09:00", end: "17:00" }] },
    ],
    resolved: {
      "2026-12-25": { shifts: [], source: "holiday" },
      "2027-01-01": { shifts: [], source: "holiday" },
    },
  });

  assert.equal(special.specialHourPeriods?.length, 2);
  assert.equal(special.specialHourPeriods?.[1]?.startDate?.month, 1);
});

test("parses and merges cached Google categories", () => {
  assert.equal(
    gbpCategoriesCacheKey("us", "EN"),
    "google-business-profile:categories:US:en",
  );

  assert.equal(parseGbpCategoriesCache(null), undefined);
  assert.equal(parseGbpCategoriesCache("{"), undefined);
  assert.deepEqual(
    parseGbpCategoriesCache(
      JSON.stringify([
        { name: "categories/gcid:nail_salon", displayName: "Nail salon" },
        { displayName: "Missing name" },
      ]),
    ),
    [{ name: "categories/gcid:nail_salon", displayName: "Nail salon" }],
  );

  const merged = mergeGbpCategories(
    [{ name: "categories/gcid:spa", displayName: "Spa" }],
    { name: "categories/gcid:nail_salon", displayName: "Nail salon" },
    [{ name: "categories/gcid:spa", displayName: "Day spa" }],
  );

  assert.deepEqual(merged, [
    { name: "categories/gcid:spa", displayName: "Spa" },
    { name: "categories/gcid:nail_salon", displayName: "Nail salon" },
  ]);
});
