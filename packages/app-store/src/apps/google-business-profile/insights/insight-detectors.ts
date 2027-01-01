import { getLoggerFactory } from "@hacado/logger";
import type { ConnectedAppData, IConnectedAppProps } from "@hacado/types/apps";
import type { InsightCandidate } from "@hacado/types/avo-insights";
import { defineInsightDetector, fact } from "@hacado/utils/insight-facts";
import {
  GBP_PERFORMANCE_DROP_IMPRESSION_FLOOR,
  GBP_PERFORMANCE_DROP_RATIO,
  GBP_STALE_POST_DAYS,
  GBP_UNANSWERED_REVIEW_INSIGHT_LIMIT,
} from "../const";
import type {
  GbpPerformanceDay,
  GbpReviewItem,
  GoogleBusinessProfileConfiguration,
  ListingDiffRow,
} from "../models";
import {
  GBP_LISTING_UPDATED_EVENT_TYPE,
  GBP_PERFORMANCE_UPDATED_EVENT_TYPE,
  GBP_POSTS_UPDATED_EVENT_TYPE,
  GBP_POST_CREATED_EVENT_TYPE,
  GBP_POST_UPDATED_EVENT_TYPE,
  GBP_REVIEWS_UPDATED_EVENT_TYPE,
} from "../models/events";

type CandidateInput = Partial<InsightCandidate> &
  Pick<InsightCandidate, "occurrenceKey" | "facts">;

const dayMs = 86400000;
const GBP_PERMISSION = { resource: "app", action: "useCompany" } as const;

function insightNotifications(title: string, message: string) {
  const content = {
    title: { key: title },
    message: { key: message },
  };

  return {
    dashboard: content,
    push: content,
    email: content,
  };
}

function excerpt(value: string, max = 180) {
  const trimmed = value.trim();
  if (trimmed.length <= max) return trimmed;

  return `${trimmed.slice(0, max - 1)}…`;
}

function isUnansweredWrittenReview(review: GbpReviewItem) {
  return Boolean(review.comment.trim() && !review.reply?.trim());
}

export function unansweredReviews(reviews: GbpReviewItem[]) {
  return reviews
    .filter(isUnansweredWrittenReview)
    .slice(0, GBP_UNANSWERED_REVIEW_INSIGHT_LIMIT);
}

export function stalePostState(
  lastPostAt: string | null | undefined,
  now: Date,
) {
  if (lastPostAt == null) {
    return { stale: true, days: undefined as number | undefined };
  }

  const published = Date.parse(lastPostAt);
  if (!Number.isFinite(published)) {
    return { stale: true, days: undefined as number | undefined };
  }

  const days = Math.floor((+now - published) / dayMs);
  return { stale: days >= GBP_STALE_POST_DAYS, days };
}

export function listingDriftFields(diff: ListingDiffRow[]) {
  return diff.filter((row) => !row.same).map((row) => row.field);
}

function sumWindow(
  days: GbpPerformanceDay[],
  key: "impressions" | "websiteClicks",
) {
  return days.reduce((total, day) => total + (day[key] ?? 0), 0);
}

export function performanceDropWindows(daily: GbpPerformanceDay[]) {
  const days = [...daily].sort((a, b) => a.date.localeCompare(b.date));
  let end = days.length;

  while (
    end > 0 &&
    (days[end - 1]?.impressions ?? 0) === 0 &&
    (days[end - 1]?.websiteClicks ?? 0) === 0 &&
    (days[end - 1]?.callClicks ?? 0) === 0
  ) {
    end -= 1;
  }

  if (end < 14) return undefined;

  const recent = days.slice(end - 7, end);
  const previous = days.slice(end - 14, end - 7);
  const recentImpressions = sumWindow(recent, "impressions");
  const previousImpressions = sumWindow(previous, "impressions");
  const recentClicks = sumWindow(recent, "websiteClicks");
  const previousClicks = sumWindow(previous, "websiteClicks");
  const impressionsDropped =
    previousImpressions >= GBP_PERFORMANCE_DROP_IMPRESSION_FLOOR &&
    recentImpressions <= previousImpressions * GBP_PERFORMANCE_DROP_RATIO;

  const clicksDropped =
    previousClicks >= 5 &&
    recentClicks <= previousClicks * GBP_PERFORMANCE_DROP_RATIO;

  if (!impressionsDropped && !clicksDropped) return undefined;

  return {
    recentStart: recent[0]!.date,
    recentEnd: recent[recent.length - 1]!.date,
    previousImpressions,
    recentImpressions,
    previousClicks,
    recentClicks,
    impressionsChange:
      previousImpressions > 0
        ? Math.round(
            ((recentImpressions - previousImpressions) / previousImpressions) *
              100,
          )
        : 0,
    clicksChange:
      previousClicks > 0
        ? Math.round(((recentClicks - previousClicks) / previousClicks) * 100)
        : 0,
  };
}

async function loadGbpApp(
  app: ConnectedAppData,
  props: IConnectedAppProps,
): Promise<ConnectedAppData<GoogleBusinessProfileConfiguration>> {
  return (await props.services.connectedAppsService.getApp(
    app._id,
  )) as ConnectedAppData<GoogleBusinessProfileConfiguration>;
}

export function googleBusinessProfileInsightDetectors(
  app: ConnectedAppData,
  props: IConnectedAppProps,
  deps: {
    listingDiff: (
      appData: ConnectedAppData<GoogleBusinessProfileConfiguration>,
    ) => Promise<ListingDiffRow[]>;
  },
) {
  const events = [
    "app.*",
    "settings.updated",
    "schedule.changed",
    "organization.domain.changed",
  ];

  return [
    defineInsightDetector({
      id: "review-reply",
      label: "app_google-business-profile_admin.insights.unansweredReview",
      notifications: insightNotifications(
        "app_google-business-profile_admin.insights.unansweredReview",
        "app_google-business-profile_admin.insights.unansweredReviewDescription",
      ) as never,
      category: "marketing",
      cadence: "daily",
      events: [...events, GBP_REVIEWS_UPDATED_EVENT_TYPE],
      async validateAction(insight) {
        const latest = await loadGbpApp(app, props);
        const reviewId = String(insight.facts.reviewId?.value ?? "");
        const review = (latest.data?.reviews ?? []).find(
          (item) => item.id === reviewId || item.reviewId === reviewId,
        );

        return Boolean(review && !review.reply?.trim());
      },
      async detect(ctx) {
        const logger = getLoggerFactory(
          "AvoGoogleBusinessProfileInsights",
          ctx.organizationId,
        )("reviewReply");

        const latest = await loadGbpApp(app, props);
        if (!latest.data?.locationName) return [];

        const result: CandidateInput[] = unansweredReviews(
          latest.data.reviews ?? [],
        ).map((review) => ({
          occurrenceKey: `${app._id}:${review.id}`,
          priority: review.rating <= 3 ? "high" : "normal",
          facts: {
            reviewId: { value: review.id, isVisible: false },
            author: fact(
              review.author,
              "app_google-business-profile_admin.insights.facts.author",
              "text",
            ),
            rating: fact(
              review.rating,
              "app_google-business-profile_admin.insights.facts.rating",
              "number",
            ),
            comment: fact(
              excerpt(review.comment),
              "app_google-business-profile_admin.insights.facts.comment",
              "text",
            ),
            date: fact(
              review.createTime ?? review.updateTime ?? "",
              "app_google-business-profile_admin.insights.facts.reviewDate",
              "datetime",
            ),
          },
          appIds: [app._id],
          permissions: [GBP_PERMISSION],
          actions: [
            {
              id: "prepare",
              kind: "prepare",
              assets: [`app:${app._id}:review-reply`],
            },
            {
              id: "open-reviews",
              kind: "link",
              href: `/dashboard/google-business-profile/reviews?review=${encodeURIComponent(review.id)}`,
            },
          ],
        }));

        logger.debug(
          { appId: app._id, candidateCount: result.length },
          "Google unanswered review insights evaluated",
        );

        return result;
      },
    }),
    defineInsightDetector({
      id: "stale-post",
      label: "app_google-business-profile_admin.insights.stalePost",
      notifications: insightNotifications(
        "app_google-business-profile_admin.insights.stalePost",
        "app_google-business-profile_admin.insights.stalePostDescription",
      ) as never,
      category: "marketing",
      cadence: "daily",
      events: [
        ...events,
        GBP_POSTS_UPDATED_EVENT_TYPE,
        GBP_POST_CREATED_EVENT_TYPE,
        GBP_POST_UPDATED_EVENT_TYPE,
      ],
      async detect(ctx) {
        const logger = getLoggerFactory(
          "AvoGoogleBusinessProfileInsights",
          ctx.organizationId,
        )("stalePost");

        const latest = await loadGbpApp(app, props);
        if (!latest.data?.locationName || !latest.data.lastPostsFetchedAt) {
          return [];
        }

        const state = stalePostState(latest.data.lastPostAt, ctx.now);
        if (!state.stale) return [];

        const result: CandidateInput[] = [
          {
            occurrenceKey: `${app._id}:${latest.data.lastPostAt ?? "none"}`,
            facts: {
              lastPublished: fact(
                latest.data.lastPostAt ?? "",
                "app_google-business-profile_admin.insights.facts.lastPublished",
                "date",
              ),
              days: fact(
                state.days ?? GBP_STALE_POST_DAYS,
                "app_google-business-profile_admin.insights.facts.daysSincePublished",
                "number",
              ),
            },
            appIds: [app._id],
            permissions: [GBP_PERMISSION],
            actions: [
              {
                id: "prepare",
                kind: "prepare",
                assets: [`app:${app._id}:post`],
              },
              {
                id: "open-posts",
                kind: "link",
                href: "/dashboard/google-business-profile/posts",
              },
            ],
          },
        ];

        logger.debug(
          { appId: app._id, candidateCount: result.length },
          "Google stale post insight evaluated",
        );

        return result;
      },
    }),
    defineInsightDetector({
      id: "listing-drift",
      label: "app_google-business-profile_admin.insights.listingDrift",
      notifications: insightNotifications(
        "app_google-business-profile_admin.insights.listingDrift",
        "app_google-business-profile_admin.insights.listingDriftDescription",
      ) as never,
      category: "operations",
      cadence: "daily",
      events: [...events, GBP_LISTING_UPDATED_EVENT_TYPE],
      async detect(ctx) {
        const logger = getLoggerFactory(
          "AvoGoogleBusinessProfileInsights",
          ctx.organizationId,
        )("listingDrift");

        const latest = await loadGbpApp(app, props);
        if (!latest.data?.locationName) return [];

        const fields = listingDriftFields(await deps.listingDiff(latest));
        if (!fields.length) return [];

        const result: CandidateInput[] = [
          {
            occurrenceKey: `${app._id}:${fields.join(",")}`,
            facts: {
              fields: fact(
                fields.join(", "),
                "app_google-business-profile_admin.insights.facts.fields",
                "text",
              ),
              count: fact(
                fields.length,
                "app_google-business-profile_admin.insights.facts.fieldCount",
                "number",
              ),
            },
            appIds: [app._id],
            permissions: [GBP_PERMISSION],
            actions: [
              {
                id: "open-listing",
                kind: "link",
                href: "/dashboard/google-business-profile/listing",
              },
            ],
          },
        ];

        logger.debug(
          { appId: app._id, candidateCount: result.length, fields },
          "Google listing drift insight evaluated",
        );

        return result;
      },
    }),
    defineInsightDetector({
      id: "performance-drop",
      label: "app_google-business-profile_admin.insights.performanceDrop",
      notifications: insightNotifications(
        "app_google-business-profile_admin.insights.performanceDrop",
        "app_google-business-profile_admin.insights.performanceDropDescription",
      ) as never,
      category: "growth",
      cadence: "weekly",
      events: [...events, GBP_PERFORMANCE_UPDATED_EVENT_TYPE],
      async detect(ctx) {
        const logger = getLoggerFactory(
          "AvoGoogleBusinessProfileInsights",
          ctx.organizationId,
        )("performanceDrop");

        const latest = await loadGbpApp(app, props);
        const windows = performanceDropWindows(
          latest.data?.performance?.daily ?? [],
        );

        if (!windows) return [];

        const week = new Date(`${windows.recentEnd}T00:00:00Z`);
        week.setUTCDate(week.getUTCDate() - ((week.getUTCDay() + 6) % 7));

        const result: CandidateInput[] = [
          {
            occurrenceKey: `${app._id}:${week.toISOString().slice(0, 10)}`,
            facts: {
              previousImpressions: fact(
                windows.previousImpressions,
                "app_google-business-profile_admin.insights.facts.previousImpressions",
                "number",
              ),
              recentImpressions: fact(
                windows.recentImpressions,
                "app_google-business-profile_admin.insights.facts.recentImpressions",
                "number",
              ),
              impressionsChange: fact(
                windows.impressionsChange,
                "app_google-business-profile_admin.insights.facts.impressionsChange",
                "percent",
              ),
              previousClicks: fact(
                windows.previousClicks,
                "app_google-business-profile_admin.insights.facts.previousClicks",
                "number",
              ),
              recentClicks: fact(
                windows.recentClicks,
                "app_google-business-profile_admin.insights.facts.recentClicks",
                "number",
              ),
            },
            appIds: [app._id],
            permissions: [GBP_PERMISSION],
            actions: [
              {
                id: "open-performance",
                kind: "link",
                href: "/dashboard/google-business-profile/performance",
              },
              {
                id: "prepare",
                kind: "prepare",
                assets: [`app:${app._id}:post`],
              },
            ],
          },
        ];

        logger.debug(
          { appId: app._id, candidateCount: result.length },
          "Google performance drop insight evaluated",
        );

        return result;
      },
    }),
  ];
}
