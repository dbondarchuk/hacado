import type { EventEnvelope } from "@hacado/types/events";
import assert from "node:assert/strict";
import { it } from "node:test";
import { GOOGLE_BUSINESS_PROFILE_APP_EVENTS } from "./app-events";
import type { GbpReviewItem } from "./models";
import {
  GBP_LISTING_UPDATED_EVENT_TYPE,
  GBP_POST_CREATED_EVENT_TYPE,
  GBP_REVIEWS_UPDATED_EVENT_TYPE,
  type GbpListingUpdatedPayload,
  type GbpPostCreatedPayload,
  type GbpReviewsUpdatedPayload,
} from "./models/events";

function eventDef(type: string) {
  return GOOGLE_BUSINESS_PROFILE_APP_EVENTS.events?.find(
    (event) => event.type === type,
  );
}

function review(
  id: string,
  comment: string,
  reply?: string,
  rating = 5,
): GbpReviewItem {
  return { id, reviewId: id, author: "Alex", rating, comment, reply };
}

function reviewsEnvelope(
  newReviews: GbpReviewItem[],
): EventEnvelope<GbpReviewsUpdatedPayload> {
  return {
    id: "event-1",
    type: GBP_REVIEWS_UPDATED_EVENT_TYPE,
    organizationId: "org",
    createdAt: new Date(),
    source: { actor: "system" },
    payload: {
      appId: "gbp",
      reviews: newReviews,
      newReviews,
      reviewSummary: { averageRating: 5, reviewCount: newReviews.length },
      fetchedAt: "2026-01-02T00:00:00Z",
    },
  };
}

it("does not record activity for newly posted Google reviews", () => {
  assert.equal(eventDef(GBP_REVIEWS_UPDATED_EVENT_TYPE)?.recordActivity, false);
});

it("notifies admins only for new unanswered Google reviews", async () => {
  const reviewsEvent = eventDef(GBP_REVIEWS_UPDATED_EVENT_TYPE)!;
  assert.equal(typeof reviewsEvent.dashboardNotification, "function");
  if (typeof reviewsEvent.dashboardNotification !== "function") {
    return;
  }

  const notify = reviewsEvent.dashboardNotification;
  const none = await notify(
    reviewsEnvelope([review("a", "Nice", "Thanks")]),
    {} as never,
    async () => undefined as never,
  );

  assert.equal(none, null);

  const single = await notify(
    reviewsEnvelope([review("a", "Nice")]),
    {} as never,
    async () => undefined as never,
  );

  assert.equal(
    single?.toast?.title.key,
    "app_google-business-profile_admin.notifications.newReview.title",
  );

  const many = await notify(
    reviewsEnvelope([review("a", "Nice"), review("b", "Okay")]),
    {} as never,
    async () => undefined as never,
  );

  assert.equal(
    many?.toast?.title.key,
    "app_google-business-profile_admin.notifications.newReviews.title",
  );
});

it("records activity for member listing updates but not cache refreshes", async () => {
  const listingEvent = eventDef(GBP_LISTING_UPDATED_EVENT_TYPE)!;
  assert.equal(typeof listingEvent.recordActivity, "function");
  if (typeof listingEvent.recordActivity !== "function") {
    return;
  }

  const recordActivity = listingEvent.recordActivity;
  const refresh: EventEnvelope<GbpListingUpdatedPayload> = {
    id: "event-1",
    type: GBP_LISTING_UPDATED_EVENT_TYPE,
    organizationId: "org",
    createdAt: new Date(),
    source: { actor: "system" },
    payload: { appId: "gbp", diff: [] },
  };

  assert.equal(
    await recordActivity(refresh, {} as never, async () => undefined as never),
    false,
  );

  const pushed = await recordActivity(
    {
      ...refresh,
      source: { actor: "member", actorId: "m1" },
      payload: { appId: "gbp", action: "push", fields: ["phone"] },
    },
    {} as never,
    async () => undefined as never,
  );

  assert.equal(
    pushed && typeof pushed === "object" && "title" in pushed
      ? (pushed.title as { key: string }).key
      : undefined,
    "app_google-business-profile_admin.events.listingUpdated.title",
  );
});

it("records activity for published Google posts", async () => {
  const postEvent = eventDef(GBP_POST_CREATED_EVENT_TYPE)!;
  assert.equal(typeof postEvent.recordActivity, "function");
  if (typeof postEvent.recordActivity !== "function") {
    return;
  }

  const recorded = await postEvent.recordActivity(
    {
      id: "event-1",
      type: GBP_POST_CREATED_EVENT_TYPE,
      organizationId: "org",
      createdAt: new Date(),
      source: { actor: "member", actorId: "m1" },
      payload: {
        appId: "gbp",
        post: { name: "posts/1", summary: "Hello" },
      },
    } satisfies EventEnvelope<GbpPostCreatedPayload>,
    {} as never,
    async () => undefined as never,
  );

  assert.equal(
    recorded && typeof recorded === "object" && "title" in recorded
      ? (recorded.title as { key: string }).key
      : undefined,
    "app_google-business-profile_admin.events.postCreated.title",
  );
});
