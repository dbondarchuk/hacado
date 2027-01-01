import type { ConnectedAppData, IConnectedAppProps } from "@hacado/types/apps";
import assert from "node:assert/strict";
import { it } from "node:test";
import type { GbpPerformanceDay, GbpReviewItem } from "../models";
import {
  GBP_LISTING_UPDATED_EVENT_TYPE,
  GBP_PERFORMANCE_UPDATED_EVENT_TYPE,
  GBP_POSTS_UPDATED_EVENT_TYPE,
  GBP_REVIEWS_UPDATED_EVENT_TYPE,
} from "../models/events";
import {
  googleBusinessProfileInsightDetectors,
  listingDriftFields,
  performanceDropWindows,
  stalePostState,
  unansweredReviews,
} from "./insight-detectors";

const now = new Date("2026-06-15T15:00:00Z");
const app = {
  _id: "gbp-install",
  name: "google-business-profile",
  organizationId: "org",
} as ConnectedAppData;

function review(
  id: string,
  comment: string,
  reply?: string,
  rating = 5,
): GbpReviewItem {
  return { id, reviewId: id, author: id, rating, comment, reply };
}

function day(
  date: string,
  impressions: number,
  websiteClicks = 0,
): GbpPerformanceDay {
  return {
    date,
    impressions,
    impressionsSearch: impressions,
    impressionsMaps: 0,
    websiteClicks,
    callClicks: 0,
    directionRequests: 0,
    messagingClicks: 0,
    bookings: 0,
    foodMenuClicks: 0,
  };
}

it("picks unanswered reviews with text and caps the list", () => {
  const found = unansweredReviews([
    review("a", "Great"),
    review("b", "Thanks", "You're welcome"),
    review("c", ""),
    review("d", "Okay"),
    review("e", "Nice"),
    review("f", "Wow"),
  ]);

  assert.deepEqual(
    found.map((item) => item.id),
    ["a", "d", "e"],
  );
});

it("treats a missing or week-old Google post as stale", () => {
  assert.equal(stalePostState(null, now).stale, true);
  assert.equal(
    stalePostState(new Date(+now - 8 * 86400000).toISOString(), now).stale,
    true,
  );

  assert.equal(
    stalePostState(new Date(+now - 2 * 86400000).toISOString(), now).stale,
    false,
  );
});

it("lists listing fields that differ", () => {
  assert.deepEqual(
    listingDriftFields([
      { field: "name", hacado: "A", google: "A", same: true },
      { field: "phone", hacado: "1", google: "2", same: false },
    ]),
    ["phone"],
  );
});

it("detects a Google performance drop after skipping trailing empty days", () => {
  const daily = [
    ...Array.from({ length: 7 }, (_, index) =>
      day(`2026-06-0${index + 1}`, 40, 10),
    ),
    ...Array.from({ length: 7 }, (_, index) =>
      day(`2026-06-${String(index + 8).padStart(2, "0")}`, 20, 4),
    ),
    day("2026-06-15", 0, 0),
  ];

  const windows = performanceDropWindows(daily);
  assert.ok(windows);
  assert.equal(windows?.previousImpressions, 280);
  assert.equal(windows?.recentImpressions, 140);
});

it("groups rolling performance drops by reporting week", async () => {
  let daily = Array.from({ length: 16 }, (_, index) =>
    day(`2026-06-${String(index + 1).padStart(2, "0")}`, index < 7 ? 40 : 10),
  );

  const detectors = googleBusinessProfileInsightDetectors(
    app,
    {
      services: {
        connectedAppsService: {
          getApp: async () => ({ ...app, data: { performance: { daily } } }),
        },
      },
    } as unknown as IConnectedAppProps,
    { listingDiff: async () => [] },
  );

  const detector = detectors[3]!;
  const ctx = { organizationId: "org", services: {} as never, now };
  assert.equal(detector.cadence, "weekly");
  daily = daily.slice(0, 14);
  const first = await detector.detect(ctx);
  daily = [...daily, day("2026-06-15", 10)];
  const nextWeek = await detector.detect(ctx);
  daily = [...daily, day("2026-06-16", 10)];
  const sameWeek = await detector.detect(ctx);
  assert.equal(first.length, 1);
  assert.equal(nextWeek.length, 1);
  assert.equal(sameWeek.length, 1);
  assert.notEqual(first[0]!.occurrenceKey, nextWeek[0]!.occurrenceKey);
  assert.equal(nextWeek[0]!.occurrenceKey, sameWeek[0]!.occurrenceKey);
});

it("creates unanswered review insights from cached Google reviews", async () => {
  const detectors = googleBusinessProfileInsightDetectors(
    app,
    {
      services: {
        connectedAppsService: {
          getApp: async () => ({
            ...app,
            data: {
              locationName: "locations/2",
              reviews: [review("r1", "Lovely visit")],
            },
          }),
        },
      },
    } as unknown as IConnectedAppProps,
    { listingDiff: async () => [] },
  );

  assert.ok(detectors[0]!.events.includes(GBP_REVIEWS_UPDATED_EVENT_TYPE));
  assert.ok(detectors[1]!.events.includes(GBP_POSTS_UPDATED_EVENT_TYPE));
  assert.ok(detectors[2]!.events.includes(GBP_LISTING_UPDATED_EVENT_TYPE));
  assert.ok(detectors[3]!.events.includes(GBP_PERFORMANCE_UPDATED_EVENT_TYPE));

  const findings = await detectors[0]!.detect({
    organizationId: "org",
    services: {} as never,
    now,
  });

  assert.equal(findings.length, 1);
  assert.equal(findings[0]!.facts.author?.value, "r1");
  assert.deepEqual(findings[0]!.actions[0]!.assets, [
    "app:gbp-install:review-reply",
  ]);
});
