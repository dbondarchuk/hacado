import assert from "node:assert/strict";
import { test } from "node:test";
import {
  executeGoogleBusinessProfileAiTool,
  GOOGLE_BUSINESS_PROFILE_AI_TOOL_DEFINITIONS,
} from "./tools";

const context = {
  appData: { _id: "app" } as any,
  getListing: async () => ({
    locationName: "locations/2",
    title: "Studio",
    autoPushHours: true,
    autoPushUrls: true,
    autoPushDescription: false,
    diff: [],
  }),
  listPhotos: async () => [],
  listPosts: async () => [],
  listReviews: async () => [],
  listPublicPhotos: async () => [
    {
      id: "a1",
      filename: "public/front.jpg",
      url: "https://example.com/front.jpg",
    },
  ],
  getPerformance: async (days: 7 | 30) => ({
    available: true,
    days,
    startDate: "2026-12-01",
    endDate: "2026-12-27",
    totals: {
      impressions: 120,
      impressionsSearch: 80,
      impressionsMaps: 40,
      websiteClicks: 12,
      callClicks: 4,
      directionRequests: 6,
      messagingClicks: 1,
      bookings: 0,
      foodMenuClicks: 0,
    },
    daily: [],
    keywords: [{ keyword: "hair salon", value: 40 }],
  }),
};

test("Google Business Profile Avo reads listing performance", async () => {
  const result = (await executeGoogleBusinessProfileAiTool(
    "get_google_business_performance",
    { days: 7 },
    context,
  )) as { days?: number; totals?: { impressions?: number } };

  assert.equal(result.days, 7);
  assert.equal(result.totals?.impressions, 120);
});

test("Google Business Profile Avo reads public photos", async () => {
  const result = (await executeGoogleBusinessProfileAiTool(
    "list_public_photos",
    {},
    context,
  )) as { photos: Array<{ filename: string }> };

  assert.equal(result.photos[0]?.filename, "public/front.jpg");
});

test("Google Business Profile listing name updates require confirmation", async () => {
  const result = (await executeGoogleBusinessProfileAiTool(
    "propose_update_google_listing",
    { fields: ["name"] },
    context,
  )) as { error?: string };

  assert.match(result.error ?? "", /confirmPrimary/);
});

test("Google Business Profile hours auto-update can be proposed off", async () => {
  const result = (await executeGoogleBusinessProfileAiTool(
    "propose_set_google_hours_auto_update",
    { enabled: false },
    context,
  )) as {
    proposal?: { payload?: { autoPushHours?: boolean; action?: string } };
  };

  assert.equal(result.proposal?.payload?.action, "set-settings");
  assert.equal(result.proposal?.payload?.autoPushHours, false);
});

test("Google Business Profile Avo can propose a review reply", async () => {
  const result = (await executeGoogleBusinessProfileAiTool(
    "propose_reply_google_review",
    { reviewId: "r1", comment: "Thank you for visiting" },
    context,
  )) as {
    proposal?: { payload?: { action?: string; reviewId?: string } };
  };

  assert.equal(result.proposal?.payload?.action, "reply-review");
  assert.equal(result.proposal?.payload?.reviewId, "r1");
});

test("Google Business Profile Avo tools require company app access", () => {
  assert.ok(GOOGLE_BUSINESS_PROFILE_AI_TOOL_DEFINITIONS.length > 0);

  for (const tool of GOOGLE_BUSINESS_PROFILE_AI_TOOL_DEFINITIONS) {
    assert.deepEqual(tool.auth?.requiredPermission, {
      resource: "app",
      action: "useCompany",
    });
  }
});
