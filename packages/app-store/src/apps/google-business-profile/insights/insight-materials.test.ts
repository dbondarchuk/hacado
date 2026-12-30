import type { ConnectedAppData } from "@hacado/types/apps";
import type { InsightCandidate } from "@hacado/types/avo-insights";
import assert from "node:assert/strict";
import { it } from "node:test";
import {
  gbpInsightMaterialAssets,
  gbpInsightMaterialAssetsForInsight,
  gbpInsightReplyVoice,
  saveGbpInsightMaterial,
} from "./insight-materials";
import {
  gbpInsightPostCallToAction,
  gbpInsightPostDraftSeed,
  gbpInsightPostInstruction,
  gbpInsightPostTooSimilar,
  googlePostInsightPresentation,
} from "./insight-post";

const app = {
  _id: "gbp-install",
  name: "google-business-profile",
  organizationId: "org",
  data: {
    reviews: [
      {
        id: "r1",
        reviewId: "r1",
        author: "Jane",
        rating: 5,
        comment: "Great",
      },
    ],
  },
} as ConnectedAppData;

it("uses the first complete sentence as the Google post heading", () => {
  assert.deepEqual(
    googlePostInsightPresentation(
      "Looking for thoughtful nail care in Raleigh? VIVID Nail Studio is a private studio.",
    ),
    {
      title: "Looking for thoughtful nail care in Raleigh?",
      markdown: "VIVID Nail Studio is a private studio.",
    },
  );
});

it("keeps a one-sentence Google post intact instead of cutting mid-word", () => {
  const summary =
    "Looking for thoughtful nail care in Raleigh VIVID Nail Studio is a private studio that books one guest at a time";

  assert.deepEqual(googlePostInsightPresentation(summary), {
    title: summary,
    markdown: "",
  });
});

it("builds a Book call-to-action for insight Google posts", () => {
  assert.deepEqual(gbpInsightPostCallToAction("https://studio.example/book"), {
    actionType: "BOOK",
    url: "https://studio.example/book",
  });

  assert.deepEqual(gbpInsightPostCallToAction("  "), {
    actionType: "BOOK",
  });
});

it("prefers the event title when preparing a Google event post", () => {
  assert.deepEqual(
    googlePostInsightPresentation(
      "Join us Saturday for complimentary gel consultations.",
      "Open House Saturday",
    ),
    {
      title: "Open House Saturday",
      markdown: "Join us Saturday for complimentary gel consultations.",
    },
  );
});

it("writes Google review replies in first person for a one-person team", () => {
  assert.match(gbpInsightReplyVoice(1), /\bI, me, my\b/);
  assert.match(gbpInsightReplyVoice(1), /Do not use we or our/);
  assert.match(gbpInsightReplyVoice(2), /\bwe, our\b/);
  assert.doesNotMatch(gbpInsightReplyVoice(2), /\bI, me, my\b/);
});

it("offers a Google post for seasonal insights and a reply for unanswered reviews", () => {
  assert.deepEqual(
    gbpInsightMaterialAssets(app).map((item) => item.asset),
    ["app:gbp-install:post"],
  );

  assert.deepEqual(
    gbpInsightMaterialAssetsForInsight(app, {
      detectorId: "seasonal",
    } as InsightCandidate).map((item) => item.asset),
    ["app:gbp-install:post"],
  );

  assert.deepEqual(
    gbpInsightMaterialAssetsForInsight(app, {
      detectorId: "app:gbp-install:review-reply",
    } as InsightCandidate).map((item) => item.asset),
    ["app:gbp-install:review-reply"],
  );
});

it("asks Google post generation to load live posts via tool and use a seasonal occasion", () => {
  const instruction = gbpInsightPostInstruction({
    brief: 'Verified facts: {"occasion":"Mother\'s Day"}.',
    bookingUrl: "https://studio.example/book",
    detectorId: "seasonal",
  });

  assert.match(instruction, /Mother's Day/);
  assert.match(instruction, /list_google_business_posts/);
  assert.doesNotMatch(instruction, /e-file manicures/);
  assert.match(instruction, /holiday or occasion/);
  assert.match(instruction, /https:\/\/studio.example\/book/);

  assert.match(
    gbpInsightPostInstruction({
      brief: "Write a post.",
      avoidDraft: "Come in this week for a gel set.",
    }),
    /too similar[\s\S]*gel set/,
  );
});

it("treats a paraphrased listing pitch as too similar to an existing Google post", () => {
  const existing =
    "Looking for thoughtful nail care in Raleigh? VIVID Nail Studio specializes in European (Ukrainian) e-file manicures, gel polish manicures, structured gel strengthening, and natural nail care. Enjoy a private studio experience with care tailored to your nails. Explore the services and book your visit today!";

  const generated =
    "Vivid Nail Studio is a private nail studio in Raleigh specialising in European (Ukrainian) e-file manicures, natural nail care and structured gel strengthening. Whether you’re looking for a hygienic manicure without polish or gel strengthening for weak, thin or medium-to-long nails, explore the service details and choose the option that suits you. Book your appointment online.";

  assert.equal(gbpInsightPostTooSimilar(generated, [existing]), true);
  assert.equal(
    gbpInsightPostTooSimilar(
      "Mother's Day is around the corner. Gift a quiet hour of nail care to someone you love.",
      [existing],
    ),
    false,
  );
});

it("maps a prepared Google post onto the publish dialog draft", () => {
  assert.deepEqual(
    gbpInsightPostDraftSeed({
      summary: "Come in this week for a gel set.",
      topicType: "STANDARD",
      callToAction: {
        actionType: "BOOK",
        url: "https://studio.example/book",
      },
    }),
    {
      summary: "Come in this week for a gel set.",
      topicType: "STANDARD",
      ctaActionType: "BOOK",
      ctaUrl: "https://studio.example/book",
      assetPath: "",
      eventTitle: "",
      eventStartDate: "",
      eventEndDate: "",
    },
  );
});

it("does not store a private Google post draft when recording an insight save", async () => {
  const result = await saveGbpInsightMaterial(
    app,
    "app:gbp-install:post",
    {
      post: {
        summary: "Come in this week for a gel set.",
        callToAction: {
          actionType: "BOOK",
          url: "https://studio.example/book",
        },
      },
    },
    undefined,
    {
      getReview: async () => undefined,
      replyToReview: async () => undefined,
    },
  );

  assert.equal(result.editHref, "/dashboard/google-business-profile/posts");
});

it("refuses to post a review reply when Google already has one", async () => {
  await assert.rejects(
    saveGbpInsightMaterial(
      app,
      "app:gbp-install:review-reply",
      { reviewId: "r1", reply: "Thank you" },
      undefined,
      {
        getReview: async () => ({
          id: "r1",
          reviewId: "r1",
          author: "Jane",
          rating: 5,
          comment: "Great",
          reply: "Already replied",
        }),
        replyToReview: async () => undefined,
      },
    ),
    /already has a reply/,
  );
});

it("posts a review reply from the live Google review", async () => {
  let posted: { reviewId: string; comment: string } | undefined;
  const result = await saveGbpInsightMaterial(
    app,
    "app:gbp-install:review-reply",
    { reviewId: "r1", reply: "Thank you" },
    undefined,
    {
      getReview: async () => ({
        id: "r1",
        reviewId: "r1",
        author: "Jane",
        rating: 5,
        comment: "Great",
      }),
      replyToReview: async (reviewId, comment) => {
        posted = { reviewId, comment };
      },
    },
  );

  assert.deepEqual(posted, { reviewId: "r1", comment: "Thank you" });
  assert.equal(
    result.editHref,
    "/dashboard/google-business-profile/reviews?review=r1",
  );
});
