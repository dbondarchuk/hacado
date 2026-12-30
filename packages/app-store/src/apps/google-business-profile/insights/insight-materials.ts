import { getLoggerFactory } from "@hacado/logger";
import type {
  AIAgentRunContext,
  ConnectedAppData,
  IAvoInsightMaterialProvider,
  InsightMaterialPreparationResult,
} from "@hacado/types/apps";
import type {
  AppInsightAsset,
  AppInsightMaterialDefinition,
  InsightAsset,
  InsightCandidate,
} from "@hacado/types/avo-insights";
import { insightFactValue } from "@hacado/types/avo-insights";
import { randomUUID } from "node:crypto";
import { runGbpPostAiGenerate } from "../ai/post-run";
import { runGbpReplyAiGenerate } from "../ai/reply-run";
import { gbpBusinessVoice } from "../ai/voice";
import { GOOGLE_BUSINESS_PROFILE_APP_NAME } from "../const";
import {
  GBP_REVIEW_REPLY_MAX,
  type GbpReviewItem,
  type GoogleBusinessProfileConfiguration,
} from "../models";
import {
  gbpInsightPostCallToAction,
  gbpInsightPostInstruction,
  gbpInsightPostTooSimilar,
} from "./insight-post";

const GBP_PERMISSION = { resource: "app", action: "useCompany" } as const;

function postAsset(appId: string): AppInsightAsset {
  return `app:${appId}:post`;
}

function replyAsset(appId: string): AppInsightAsset {
  return `app:${appId}:review-reply`;
}

export function gbpInsightMaterialAssets(
  app: ConnectedAppData,
): AppInsightMaterialDefinition[] {
  return [
    {
      asset: postAsset(app._id),
      label: "app_google-business-profile_admin.insights.postMaterial",
      permissions: [GBP_PERMISSION],
    },
  ];
}

export function gbpInsightMaterialAssetsForInsight(
  app: ConnectedAppData,
  insight: InsightCandidate,
): AppInsightMaterialDefinition[] {
  if (insight.detectorId.endsWith(":review-reply")) {
    return [
      {
        asset: replyAsset(app._id),
        label: "app_google-business-profile_admin.insights.replyMaterial",
        permissions: [GBP_PERMISSION],
      },
    ];
  }

  if (
    insight.detectorId === "seasonal" ||
    insight.detectorId.endsWith(":stale-post") ||
    insight.detectorId.endsWith(":performance-drop")
  ) {
    return gbpInsightMaterialAssets(app);
  }

  return [];
}

function insightReviewId(insight: InsightCandidate | undefined) {
  return String(insightFactValue(insight?.facts.reviewId) ?? "").trim();
}

function requireUnansweredReview(review: GbpReviewItem | undefined) {
  if (!review || review.reply?.trim()) {
    throw new Error("This Google review is no longer waiting for a reply");
  }

  return review;
}

export function gbpInsightReplyVoice(activeMemberCount: number) {
  return gbpBusinessVoice(activeMemberCount);
}

export async function prepareGbpInsightMaterial(
  app: ConnectedAppData<GoogleBusinessProfileConfiguration>,
  input: {
    asset: InsightAsset;
    brief: string;
    websiteUrl: string;
    insight?: InsightCandidate;
  },
  context: AIAgentRunContext,
  props: {
    services: Parameters<typeof runGbpPostAiGenerate>[0]["services"];
    getReview?: (reviewId: string) => Promise<GbpReviewItem | undefined>;
    listRecentPostSummaries?: () => Promise<string[]>;
  },
): Promise<InsightMaterialPreparationResult> {
  const logger = getLoggerFactory("AvoGoogleBusinessProfileInsight")(
    "prepareInsightMaterial",
  );

  if (input.asset === postAsset(app._id)) {
    const bookingUrl =
      (input.websiteUrl &&
        (await props.services.pagesService.findBookingUrl(input.websiteUrl))) ||
      input.websiteUrl ||
      undefined;

    const voice = gbpBusinessVoice(
      await props.services.teamService.getActiveMemberCount().catch(() => 0),
    );

    const generate = (instruction: string) =>
      runGbpPostAiGenerate({
        appData: app,
        services: props.services,
        actionId: "write_post",
        instruction,
        language: context.language,
        voice,
        draft: {
          topicType: "STANDARD",
          ctaActionType: "BOOK",
          ctaUrl: bookingUrl,
        },
        signal: context.signal ?? new AbortController().signal,
        emit: () => undefined,
      });

    let result = await generate(
      gbpInsightPostInstruction({
        brief: input.brief,
        bookingUrl,
        detectorId: input.insight?.detectorId,
      }),
    );

    if (result.status !== "completed" || !result.proposal.summary?.trim()) {
      throw new Error("Google post draft is unavailable");
    }

    let summary = result.proposal.summary.trim();
    const existingPosts = props.listRecentPostSummaries
      ? await props.listRecentPostSummaries().catch(() => [])
      : [];

    if (gbpInsightPostTooSimilar(summary, existingPosts)) {
      logger.debug(
        { appId: app._id, asset: input.asset },
        "Retrying Google post because it was too similar to an existing post",
      );

      result = await generate(
        gbpInsightPostInstruction({
          brief: input.brief,
          bookingUrl,
          detectorId: input.insight?.detectorId,
          avoidDraft: summary,
        }),
      );

      if (result.status !== "completed" || !result.proposal.summary?.trim()) {
        throw new Error("Google post draft is unavailable");
      }

      summary = result.proposal.summary.trim();
    }

    const callToAction = gbpInsightPostCallToAction(
      bookingUrl || result.proposal.ctaUrl,
    );

    logger.debug(
      { appId: app._id, asset: input.asset },
      "Prepared Google post insight material",
    );

    return {
      status: "completed",
      presentation: {
        kind: "app",
        appName: GOOGLE_BUSINESS_PROFILE_APP_NAME,
      },
      data: {
        post: {
          summary,
          topicType: result.proposal.topicType ?? "STANDARD",
          callToAction,
          assetPath: result.proposal.assetPath,
          eventTitle: result.proposal.eventTitle,
          eventStartDate: result.proposal.eventStartDate,
          eventEndDate: result.proposal.eventEndDate,
        },
      },
    };
  }

  if (input.asset === replyAsset(app._id)) {
    const reviewId = insightReviewId(input.insight);
    const review = requireUnansweredReview(
      reviewId && props.getReview ? await props.getReview(reviewId) : undefined,
    );

    const activeMemberCount = await props.services.teamService
      .getActiveMemberCount()
      .catch(() => 0);

    const result = await runGbpReplyAiGenerate({
      appData: app,
      services: props.services,
      actionId: "write_reply",
      instruction: input.brief || "Write a helpful public reply.",
      language: context.language,
      voice: gbpInsightReplyVoice(activeMemberCount),
      draft: {
        reviewId: review.id,
        author: review.author,
        rating: review.rating,
        reviewComment: review.comment,
      },
      signal: context.signal ?? new AbortController().signal,
      emit: () => undefined,
    });

    const comment =
      result.status === "completed" ? result.proposal.comment?.trim() : "";

    if (!comment) {
      throw new Error("Google review reply draft is empty");
    }

    return {
      status: "completed",
      presentation: {
        kind: "app",
        appName: GOOGLE_BUSINESS_PROFILE_APP_NAME,
      },
      data: {
        reviewId: review.id,
        author: review.author,
        rating: review.rating,
        comment: review.comment,
        reply: comment.slice(0, GBP_REVIEW_REPLY_MAX),
      },
    };
  }

  throw new Error("Unsupported material");
}

export async function saveGbpInsightMaterial(
  app: ConnectedAppData<GoogleBusinessProfileConfiguration>,
  asset: InsightAsset,
  data: Record<string, unknown>,
  context: Parameters<IAvoInsightMaterialProvider["saveInsightMaterial"]>[3],
  deps: {
    getReview: (reviewId: string) => Promise<GbpReviewItem | undefined>;
    replyToReview: (reviewId: string, comment: string) => Promise<void>;
  },
) {
  if (asset === postAsset(app._id)) {
    return {
      id: randomUUID(),
      editHref: "/dashboard/google-business-profile/posts",
    };
  }

  if (asset === replyAsset(app._id)) {
    const reviewId = String(
      data.reviewId ?? insightFactValue(context?.insight.facts.reviewId) ?? "",
    ).trim();

    const comment = String(data.reply ?? data.comment ?? "").trim();
    const review = reviewId ? await deps.getReview(reviewId) : undefined;

    if (!review) {
      throw new Error("This Google review is no longer available");
    }

    if (review.reply?.trim()) {
      throw new Error("This Google review already has a reply");
    }

    if (!comment) {
      throw new Error("Google review reply is empty");
    }

    await deps.replyToReview(reviewId, comment.slice(0, GBP_REVIEW_REPLY_MAX));

    return {
      id: reviewId,
      editHref: `/dashboard/google-business-profile/reviews?review=${encodeURIComponent(reviewId)}`,
    };
  }

  throw new Error("Unsupported material");
}
