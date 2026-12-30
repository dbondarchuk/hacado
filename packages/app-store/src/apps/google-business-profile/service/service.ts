import { checkRateLimit } from "@hacado/ai-core";
import { getLocale } from "@hacado/i18n/server";
import { getLoggerFactory, LoggerFactory } from "@hacado/logger";
import {
  AIAgentRunContext,
  ApiRequest,
  AppAIToolDefinition,
  AppProcessStream,
  ConnectedAppData,
  ConnectedAppError,
  ConnectedAppRequestError,
  ConnectedAppResponse,
  ConnectedAppUninstallResult,
  createAppProcessStream,
  DemoArguments,
  IAIToolsProvider,
  IAvoActionProvider,
  IAvoInsightMaterialProvider,
  IConnectedApp,
  IConnectedAppProps,
  IDemoArgumentsProvider,
  IEventSubscriber,
  INeedsAttentionApp,
  InsightMaterialPreparationResult,
  IOAuthConnectedApp,
  IPageSeoArgumentsProvider,
  IScheduled,
  ITemplateArgumentsProvider,
  NeedsAttentionItem,
  PageSeoArguments,
  TemplateArgumentsContext,
} from "@hacado/types/apps";
import type {
  AppInsightMaterialDefinition,
  IAvoInsightProvider,
  InsightAsset,
  InsightCandidate,
} from "@hacado/types/avo-insights";
import type {
  Schedule,
  ScheduleExceptionEntity,
  ScheduleWeekDay,
} from "@hacado/types/configuration/schedule";
import {
  memberEventSource,
  ORGANIZATION_DOMAIN_CHANGED_EVENT_TYPE,
  SCHEDULE_CHANGED_EVENT_TYPE,
  SETTINGS_UPDATED_EVENT_TYPE,
  systemEventSource,
  type EventEnvelope,
  type EventSource,
  type ScheduleChangedPayload,
  type SettingsUpdatedPayload,
} from "@hacado/types/events";
import type { AppJobRequest } from "@hacado/types/jobs";
import type { Page } from "@hacado/types/pages";
import { OrganizationMember, SessionUser } from "@hacado/types/users";
import { buildAssetUrl, isLibraryPublicCandidate } from "@hacado/utils/file";
import {
  WEEKLY_SCHEDULE_EXCEPTIONS_COLLECTION_NAME,
  weekToDateRange,
} from "@hacado/utils/schedule-exception";
import { decrypt, encrypt } from "@hacado/utils/server";
import { getWeekIdentifier } from "@hacado/utils/time";
import { getAdminUrl, getWebsiteUrl } from "@hacado/utils/website";
import { OAuth2Client } from "google-auth-library";
import { DateTime } from "luxon";
import { ObjectId } from "mongodb";
import {
  parseAvoAction,
  rejectUnknownAvoAction,
} from "../../../lib/avo-action";
import { WEEKLY_SCHEDULE_APP_NAME } from "../../weekly-schedule/const";
import { getGbpPostAiAction } from "../ai/post-actions";
import { runGbpPostAiGenerate } from "../ai/post-run";
import { getGbpReplyAiAction } from "../ai/reply-actions";
import { runGbpReplyAiGenerate } from "../ai/reply-run";
import {
  executeGoogleBusinessProfileAiTool,
  GOOGLE_BUSINESS_PROFILE_AI_TOOL_DEFINITIONS,
} from "../ai/tools";
import { gbpBusinessVoice } from "../ai/voice";
import {
  GBP_ALL_ACCOUNTS_PARENT,
  GBP_CATEGORIES_CACHE_TTL_SECONDS,
  GBP_LOCATION_READ_MASK,
  GBP_PERFORMANCE_CACHE_TTL_SECONDS,
  GBP_PERFORMANCE_KEYWORD_LIMIT,
  GBP_PERFORMANCE_LOOKBACK_DAYS,
  GBP_REVIEWS_CACHE_TTL_SECONDS,
  GBP_REVIEWS_REFRESH_INTERVAL_SECONDS,
  GBP_REVIEWS_REFRESH_JOB_TYPE,
  GBP_SPECIAL_HOURS_LOOKAHEAD_DAYS,
  GOOGLE_BUSINESS_PROFILE_APP_NAME,
} from "../const";
import { googleBusinessProfileInsightDetectors } from "../insights/insight-detectors";
import {
  gbpInsightMaterialAssets,
  gbpInsightMaterialAssetsForInsight,
  prepareGbpInsightMaterial,
  saveGbpInsightMaterial,
} from "../insights/insight-materials";
import {
  addMediaRequestSchema,
  createPostRequestSchema,
  deleteMediaRequestSchema,
  deletePostRequestSchema,
  deleteReviewReplyRequestSchema,
  gbpPostAiGenerateRequestSchema,
  listingActionRequestSchema,
  replyReviewRequestSchema,
  setCategoriesRequestSchema,
  setLocationRequestSchema,
  settingsRequestSchema,
  updatePostRequestSchema,
  type GbpCategory,
  type GbpLocationListItem,
  type GbpPerformanceReport,
  type GbpReviewItem,
  type GoogleBusinessProfileConfiguration,
  type ListingField,
} from "../models";
import {
  GBP_LISTING_UPDATED_EVENT_TYPE,
  GBP_PERFORMANCE_UPDATED_EVENT_TYPE,
  GBP_PHOTO_CREATED_EVENT_TYPE,
  GBP_PHOTO_DELETED_EVENT_TYPE,
  GBP_POST_CREATED_EVENT_TYPE,
  GBP_POST_UPDATED_EVENT_TYPE,
  GBP_POSTS_UPDATED_EVENT_TYPE,
  GBP_REVIEW_REPLIED_EVENT_TYPE,
  GBP_REVIEW_REPLY_UPDATED_EVENT_TYPE,
  GBP_REVIEWS_UPDATED_EVENT_TYPE,
  GBP_SETTINGS_UPDATED_EVENT_TYPE,
} from "../models/events";
import type {
  GoogleBusinessProfileAdminAllKeys,
  GoogleBusinessProfileAdminKeys,
  GoogleBusinessProfileAdminNamespace,
} from "../translations/types";
import {
  gbpCategoriesCacheKey,
  mergeGbpCategories,
  parseGbpCategoriesCache,
} from "./categories-cache";
import {
  GoogleAuthorizationExpiredError,
  GoogleBusinessProfileClient,
  performanceLocationName,
  reviewResourceId,
} from "./google-client";
import { dataForSelectedLocation } from "./location-data";
import { updateLocationData } from "./location-update";
import {
  buildListingDiff,
  categoriesFromLocation,
  googleReviewLinkArguments,
  postalAddressToStorefront,
  regularHoursToSchedule,
  sanitizeGbpDescription,
  scheduleToRegularHours,
  specialHoursFromResolvedDays,
  specialHoursToImportedDays,
  storefrontToPostalAddress,
  type GoogleLocation,
} from "./mapping";
import {
  mergeRefreshedGoogleOAuthTokens,
  type GoogleOAuthTokens,
} from "./oauth-tokens";
import {
  buildPerformanceSnapshot,
  emptyPerformanceReport,
  performanceDateRange,
  performanceKeywordRange,
  slicePerformanceReport,
} from "./performance";
import { newlyFetchedReviews } from "./reviews-diff";
import {
  isTruthyQueryParam,
  selectGoogleReviews,
  storedReviewsMissingMedia,
  type ListGoogleReviewsQuery,
} from "./reviews-query";

const accessType = "offline";
const requiredScopes = [
  "https://www.googleapis.com/auth/userinfo.email",
  "https://www.googleapis.com/auth/business.manage",
];

const REQUIRES_LOCATION =
  "app_google-business-profile_admin.statusText.requires_location" satisfies GoogleBusinessProfileAdminAllKeys;

const AUTHORIZATION_EXPIRED =
  "app_google-business-profile_admin.statusText.authorization_expired" satisfies GoogleBusinessProfileAdminAllKeys;

const PRIMARY_FIELDS: ListingField[] = ["name", "address", "categories"];

const gbpCategoryMemoryCache = new Map<
  string,
  { expiresAt: number; categories: GbpCategory[] }
>();

function filenameFromAssetPath(value?: string): string {
  if (!value) return "";

  const trimmed = value.trim();
  const withoutOrigin = trimmed.replace(/^https?:\/\/[^/]+/i, "");
  return withoutOrigin.replace(/^\/assets\//, "").replace(/^\//, "");
}

function dateParts(value?: string) {
  if (!value) return undefined;

  const [year, month, day] = value.split("-").map(Number);
  if (!year || !month || !day) return undefined;

  return { year, month, day };
}

function googleCallToAction(cta?: { actionType: string; url?: string }) {
  if (!cta) return undefined;

  if (cta.actionType === "CALL") {
    return { actionType: "CALL" };
  }

  return { actionType: cta.actionType, url: cta.url };
}

function googleListPageQuery(request: Request) {
  const url = new URL(request.url);
  const pageToken = url.searchParams.get("pageToken") || undefined;
  const parsed = Number(url.searchParams.get("pageSize") ?? "10");

  return {
    pageToken,
    pageSize: Number.isFinite(parsed) ? parsed : 10,
  };
}

function statusTextKey(statusText: ConnectedAppData["statusText"]): string {
  if (typeof statusText === "string") return statusText;
  if (statusText && typeof statusText === "object" && "key" in statusText) {
    return String(statusText.key);
  }

  return "";
}

class GoogleBusinessProfileConnectedApp
  implements
    IOAuthConnectedApp,
    IEventSubscriber,
    INeedsAttentionApp,
    IScheduled,
    IAIToolsProvider,
    IAvoActionProvider,
    IAvoInsightProvider,
    IAvoInsightMaterialProvider,
    IDemoArgumentsProvider,
    ITemplateArgumentsProvider,
    IPageSeoArgumentsProvider,
    IConnectedApp
{
  public getInsightDetectors(app: ConnectedAppData) {
    return googleBusinessProfileInsightDetectors(app, this.props, {
      listingDiff: (appData) => this.getDiff(appData),
    });
  }

  public getInsightMaterialAssets(
    app: ConnectedAppData,
  ): AppInsightMaterialDefinition[] {
    return gbpInsightMaterialAssets(app);
  }

  public getInsightMaterialAssetsForInsight(
    app: ConnectedAppData,
    insight: InsightCandidate,
  ): AppInsightMaterialDefinition[] {
    return gbpInsightMaterialAssetsForInsight(app, insight);
  }

  public prepareInsightMaterial(
    app: ConnectedAppData<GoogleBusinessProfileConfiguration>,
    input: {
      asset: InsightAsset;
      brief: string;
      websiteUrl: string;
      insight?: InsightCandidate;
    },
    context: AIAgentRunContext,
  ): Promise<InsightMaterialPreparationResult> {
    return prepareGbpInsightMaterial(app, input, context, {
      services: this.props.services,
      getReview: (reviewId) => this.getReview(app, reviewId),
      listRecentPostSummaries: async () => {
        const page = await this.listPosts(app, { pageSize: 8 });
        return page.items
          .map((post) => post.summary?.trim() ?? "")
          .filter(Boolean);
      },
    });
  }

  public saveInsightMaterial(
    app: ConnectedAppData<GoogleBusinessProfileConfiguration>,
    asset: InsightAsset,
    data: Record<string, unknown>,
    context?: Parameters<IAvoInsightMaterialProvider["saveInsightMaterial"]>[3],
  ) {
    return saveGbpInsightMaterial(app, asset, data, context, {
      getReview: (reviewId) => this.getReview(app, reviewId),
      replyToReview: (reviewId, comment) =>
        this.replyToReview(app, { reviewId, comment }),
    });
  }

  protected readonly loggerFactory: LoggerFactory;

  public constructor(protected readonly props: IConnectedAppProps) {
    this.loggerFactory = getLoggerFactory(
      "GoogleBusinessProfileConnectedApp",
      props.organizationId,
    );
  }

  public getNeedAttentionItems(
    appData: ConnectedAppData,
    _member: OrganizationMember | null,
    _user: SessionUser,
  ): NeedsAttentionItem<
    GoogleBusinessProfileAdminNamespace,
    GoogleBusinessProfileAdminKeys
  >[] {
    const key = statusTextKey(appData.statusText);

    if (
      appData.status === "failed" ||
      key === AUTHORIZATION_EXPIRED ||
      key.includes("authorization_expired") ||
      key.includes("app_was_not_authorized_properly")
    ) {
      return [
        {
          id: "reconnect",
          fingerprint: key || "authorization-expired",
          level: "warning",
          title: {
            key: "app_google-business-profile_admin.needsAttention.reconnect.title",
          },
          description: {
            key: "app_google-business-profile_admin.needsAttention.reconnect.description",
          },
          action: {
            type: "update-app",
            label: {
              key: "app_google-business-profile_admin.needsAttention.reconnect.action",
            },
          },
          order: 40,
        },
      ];
    }

    if (key !== REQUIRES_LOCATION && !key.includes("requires_location")) {
      return [];
    }

    return [
      {
        id: "requires-location",
        fingerprint: key || "requires-location",
        level: "warning",
        title: {
          key: "app_google-business-profile_admin.needsAttention.location.title",
        },
        description: {
          key: "app_google-business-profile_admin.needsAttention.location.description",
        },
        action: {
          type: "update-app",
          label: {
            key: "app_google-business-profile_admin.needsAttention.location.action",
          },
        },
        order: 50,
      },
    ];
  }

  public getRequiredPermissionForAdminCall() {
    return { resource: "app", action: "useCompany" } as const;
  }

  public getRequiredPermissionForAvoAction() {
    return { resource: "app", action: "useCompany" } as const;
  }

  public async processAvoAction(
    appData: ConnectedAppData<GoogleBusinessProfileConfiguration>,
    action: string,
    payload: Record<string, unknown>,
    user?: SessionUser,
    source?: EventSource,
  ) {
    const eventSource =
      source ??
      (user?.memberId
        ? memberEventSource(user.memberId)
        : { actor: "member" as const });

    switch (action) {
      case "import": {
        const data = parseAvoAction(
          listingActionRequestSchema,
          payload,
          "invalid_google_business_profile_request",
        );

        await this.importFields(appData, data.fields);
        await this.emitAppEvent(
          GBP_LISTING_UPDATED_EVENT_TYPE,
          {
            appId: appData._id,
            action: "import",
            fields: data.fields,
          },
          eventSource,
        );

        return;
      }
      case "push": {
        const data = parseAvoAction(
          listingActionRequestSchema,
          payload,
          "invalid_google_business_profile_request",
        );

        const needsConfirm = data.fields.some((field: ListingField) =>
          PRIMARY_FIELDS.includes(field),
        );

        if (needsConfirm && !data.confirmPrimary) {
          throw new ConnectedAppRequestError(
            "primary_fields_require_confirmation",
            { fields: data.fields },
            400,
          );
        }

        await this.pushFields(appData, data.fields);
        await this.emitAppEvent(
          GBP_LISTING_UPDATED_EVENT_TYPE,
          {
            appId: appData._id,
            action: "push",
            fields: data.fields,
          },
          eventSource,
        );

        return;
      }
      case "set-settings": {
        const data = parseAvoAction(
          settingsRequestSchema,
          payload,
          "invalid_google_business_profile_request",
        );

        await this.props.update({
          data: { ...(appData.data ?? {}), ...data },
        });

        await this.emitAppEvent(
          GBP_SETTINGS_UPDATED_EVENT_TYPE,
          { appId: appData._id, settings: data },
          eventSource,
        );

        return;
      }
      case "add-photo": {
        const data = parseAvoAction(
          addMediaRequestSchema,
          payload,
          "invalid_google_business_profile_request",
        );

        const photo = await this.addPhoto(appData, data);
        await this.emitAppEvent(
          GBP_PHOTO_CREATED_EVENT_TYPE,
          { appId: appData._id, photo },
          eventSource,
        );

        return photo;
      }
      case "delete-photo": {
        const data = parseAvoAction(
          deleteMediaRequestSchema,
          payload,
          "invalid_google_business_profile_request",
        );

        await this.deletePhoto(appData, data.name);
        await this.emitAppEvent(
          GBP_PHOTO_DELETED_EVENT_TYPE,
          { appId: appData._id, name: data.name },
          eventSource,
        );

        return;
      }
      case "create-post": {
        const data = parseAvoAction(
          createPostRequestSchema,
          payload,
          "invalid_google_business_profile_request",
        );

        const post = await this.createPost(appData, data);
        await this.emitAppEvent(
          GBP_POST_CREATED_EVENT_TYPE,
          { appId: appData._id, post },
          eventSource,
        );

        return post;
      }
      case "update-post": {
        const data = parseAvoAction(
          updatePostRequestSchema,
          payload,
          "invalid_google_business_profile_request",
        );

        const post = await this.updatePost(appData, data);
        await this.emitAppEvent(
          GBP_POST_UPDATED_EVENT_TYPE,
          { appId: appData._id, post },
          eventSource,
        );

        return post;
      }
      case "delete-post": {
        const data = parseAvoAction(
          deletePostRequestSchema,
          payload,
          "invalid_google_business_profile_request",
        );

        await this.deletePost(appData, data.name);
        return;
      }
      case "reply-review": {
        const data = parseAvoAction(
          replyReviewRequestSchema,
          payload,
          "invalid_google_business_profile_request",
        );

        await this.replyToReview(appData, data, eventSource);
        return;
      }
      case "delete-review-reply": {
        const data = parseAvoAction(
          deleteReviewReplyRequestSchema,
          payload,
          "invalid_google_business_profile_request",
        );

        await this.deleteReviewReply(appData, data.reviewId);
        return;
      }
      default:
        rejectUnknownAvoAction(action);
    }
  }

  public async processAdminCall(
    appData: ConnectedAppData<GoogleBusinessProfileConfiguration>,
    slug: string[],
    request: Request,
    user?: SessionUser,
    source?: EventSource,
  ): Promise<Response | AppProcessStream | undefined> {
    const logger = this.loggerFactory("processAdminCall");
    logger.debug(
      { appId: appData._id, slug, method: request.method },
      "Processing Google Business Profile admin call",
    );

    if (
      slug.length !== 1 &&
      !(slug[0] === "ai" && slug[1] === "generate" && slug.length === 2)
    ) {
      logger.debug(
        { appId: appData._id, slug },
        "Ignoring Google Business Profile admin call with unexpected slug",
      );

      return undefined;
    }

    const route = slug[0];

    try {
      return await this.dispatchAdminCall(
        appData,
        slug,
        request,
        source ??
          (user?.memberId
            ? memberEventSource(user.memberId)
            : { actor: "member" }),
      );
    } catch (error) {
      if (error instanceof GoogleAuthorizationExpiredError) {
        await this.markAuthorizationExpired(appData);
        throw new ConnectedAppRequestError(
          "google_business_profile_reconnect_required",
          {},
          401,
          error.message,
        );
      }

      if (
        error instanceof ConnectedAppRequestError &&
        (error.status ?? 500) < 500
      ) {
        logger.debug(
          { appId: appData._id, route, method: request.method, error },
          "Google Business Profile admin call rejected",
        );
      } else {
        logger.error(
          { appId: appData._id, route, method: request.method, error },
          "Google Business Profile admin call failed",
        );
      }

      throw error;
    }
  }

  private async processGbpPostAiGenerate(
    appData: ConnectedAppData<GoogleBusinessProfileConfiguration>,
    request: Request,
  ) {
    const logger = this.loggerFactory("processGbpPostAiGenerate");
    const parsed = gbpPostAiGenerateRequestSchema.safeParse(
      await request.json(),
    );

    if (!parsed.success) {
      logger.debug(
        { appId: appData._id, error: parsed.error.message },
        "Rejected Google Business Profile post AI payload",
      );

      throw new ConnectedAppRequestError(
        "invalid_google_business_profile_request",
        { request: parsed.error.message },
        400,
      );
    }

    const rate = checkRateLimit({
      key: `google-business-profile-ai:${appData.organizationId}`,
      limit: Number(process.env.AI_RATE_LIMIT ?? 30),
      windowMs: Number(process.env.AI_RATE_WINDOW_MS ?? 60_000),
    });

    if (!rate.allowed) {
      throw new ConnectedAppRequestError(
        "google_business_profile_ai_rate_limited",
        { resetAt: rate.resetAt },
        429,
        "Google Business Profile AI rate limit exceeded",
      );
    }

    const reviewId = parsed.data.reviewId?.trim();
    const isReply = Boolean(reviewId);
    const action = isReply
      ? getGbpReplyAiAction(parsed.data.actionId)
      : getGbpPostAiAction(parsed.data.actionId);

    if (!action) {
      throw new ConnectedAppRequestError(
        "google_business_profile_ai_unknown_action",
        { actionId: parsed.data.actionId },
        400,
        "Unknown Google Business Profile AI action",
      );
    }

    const instruction =
      parsed.data.instruction?.trim() ||
      (action.id === "custom_instruction" ? "" : action.message);

    if (!instruction) {
      throw new ConnectedAppRequestError(
        "google_business_profile_ai_instruction_required",
        {},
        400,
        "Instruction is required",
      );
    }

    let language = "en";
    try {
      language = await getLocale();
    } catch {
      language = "en";
    }

    const activeMemberCount = await this.props.services.teamService
      .getActiveMemberCount()
      .catch(() => 0);

    const voice = gbpBusinessVoice(activeMemberCount);

    logger.debug(
      { appId: appData._id, actionId: action.id, isReply },
      "Starting Google Business Profile AI generate",
    );

    return createAppProcessStream(async ({ emit, signal }) => {
      try {
        if (isReply) {
          const result = await runGbpReplyAiGenerate({
            appData,
            services: this.props.services,
            actionId: action.id,
            instruction,
            language,
            voice,
            draft: {
              reviewId: reviewId!,
              author: parsed.data.author ?? "",
              rating: parsed.data.rating ?? 0,
              reviewComment: parsed.data.reviewComment ?? "",
              reply: parsed.data.reply,
            },
            signal,
            emit,
          });

          if (result.status !== "completed") return result;

          return {
            ...result,
            proposal: {
              comment: result.proposal.comment,
              summary: result.proposal.summaryText?.trim() || undefined,
            },
          };
        }

        return await runGbpPostAiGenerate({
          appData,
          services: this.props.services,
          actionId: action.id,
          instruction,
          language,
          voice,
          draft: {
            summary: parsed.data.summary,
            topicType: parsed.data.topicType,
            ctaUrl: parsed.data.ctaUrl,
            ctaActionType: parsed.data.ctaActionType,
            assetPath: parsed.data.assetPath,
            eventTitle: parsed.data.eventTitle,
            eventStartDate: parsed.data.eventStartDate,
            eventEndDate: parsed.data.eventEndDate,
          },
          signal,
          emit,
        });
      } catch (error: any) {
        if (
          (error instanceof DOMException && error.name === "AbortError") ||
          (error instanceof Error && error.name === "AbortError") ||
          signal.aborted
        ) {
          throw error;
        }

        if (error instanceof ConnectedAppRequestError) throw error;

        throw new ConnectedAppRequestError(
          "google_business_profile_ai_generate_failed",
          {},
          500,
          error?.message || "Failed to generate Google Business Profile post",
        );
      }
    });
  }

  private async dispatchAdminCall(
    appData: ConnectedAppData<GoogleBusinessProfileConfiguration>,
    slug: string[],
    request: Request,
    source: EventSource,
  ): Promise<Response | AppProcessStream | undefined> {
    const logger = this.loggerFactory("dispatchAdminCall");
    const route = slug[0];
    logger.debug(
      { appId: appData._id, route, method: request.method },
      "Dispatching Google Business Profile admin call",
    );

    if (
      slug[0] === "ai" &&
      slug[1] === "generate" &&
      request.method === "POST"
    ) {
      return this.processGbpPostAiGenerate(appData, request);
    }

    if (route === "locations" && request.method === "GET") {
      return Response.json(await this.listLocations(appData));
    }

    if (route === "location") {
      if (request.method === "GET") {
        logger.debug(
          {
            appId: appData._id,
            locationName: appData.data?.locationName ?? "",
          },
          "Returning selected Google Business Profile location",
        );

        return Response.json({
          accountName: appData.data?.accountName ?? "",
          locationName: appData.data?.locationName ?? "",
          title: appData.data?.title ?? "",
        });
      }

      if (request.method === "PUT") {
        const parsed = setLocationRequestSchema.safeParse(await request.json());
        if (!parsed.success) {
          logger.debug(
            { appId: appData._id, error: parsed.error.message },
            "Rejected Google Business Profile location payload",
          );

          throw new ConnectedAppRequestError(
            "invalid_google_business_profile_request",
            { request: parsed.error.message },
            400,
          );
        }

        await this.saveLocation(appData, parsed.data.location);
        logger.info(
          {
            appId: appData._id,
            locationName: parsed.data.location.locationName,
          },
          "Saved Google Business Profile location",
        );

        return Response.json(null);
      }
    }

    if (route === "categories" && request.method === "GET") {
      return Response.json(await this.listCategories(appData));
    }

    if (route === "categories" && request.method === "PUT") {
      const parsed = setCategoriesRequestSchema.safeParse(await request.json());
      if (!parsed.success) {
        logger.debug(
          { appId: appData._id, error: parsed.error.message },
          "Rejected Google Business Profile categories payload",
        );

        throw new ConnectedAppRequestError(
          "invalid_google_business_profile_request",
          { request: parsed.error.message },
          400,
        );
      }

      await this.props.update({
        data: {
          ...(appData.data ?? {}),
          primaryCategory: parsed.data.primaryCategory,
          additionalCategories: parsed.data.additionalCategories ?? [],
        },
      });

      logger.info(
        {
          appId: appData._id,
          primaryCategory: parsed.data.primaryCategory.name,
        },
        "Saved Google Business Profile categories",
      );

      return Response.json(null);
    }

    if (route === "diff" && request.method === "GET") {
      return Response.json(await this.getDiff(appData));
    }

    if (route === "import" && request.method === "POST") {
      const parsed = listingActionRequestSchema.safeParse(await request.json());
      if (!parsed.success) {
        logger.debug(
          { appId: appData._id, error: parsed.error.message },
          "Rejected Google Business Profile import payload",
        );

        throw new ConnectedAppRequestError(
          "invalid_google_business_profile_request",
          { request: parsed.error.message },
          400,
        );
      }

      await this.importFields(appData, parsed.data.fields);
      await this.emitAppEvent(
        GBP_LISTING_UPDATED_EVENT_TYPE,
        {
          appId: appData._id,
          action: "import",
          fields: parsed.data.fields,
        },
        source,
      );

      logger.info(
        { appId: appData._id, fields: parsed.data.fields },
        "Imported Google Business Profile fields",
      );

      return Response.json(null);
    }

    if (route === "push" && request.method === "POST") {
      const parsed = listingActionRequestSchema.safeParse(await request.json());
      if (!parsed.success) {
        logger.debug(
          { appId: appData._id, error: parsed.error.message },
          "Rejected Google Business Profile push payload",
        );

        throw new ConnectedAppRequestError(
          "invalid_google_business_profile_request",
          { request: parsed.error.message },
          400,
        );
      }

      const needsConfirm = parsed.data.fields.some((field) =>
        PRIMARY_FIELDS.includes(field),
      );

      if (needsConfirm && !parsed.data.confirmPrimary) {
        logger.debug(
          { appId: appData._id, fields: parsed.data.fields },
          "Google Business Profile push requires primary field confirmation",
        );

        throw new ConnectedAppRequestError(
          "primary_fields_require_confirmation",
          { fields: parsed.data.fields },
          400,
        );
      }

      await this.pushFields(appData, parsed.data.fields);
      await this.emitAppEvent(
        GBP_LISTING_UPDATED_EVENT_TYPE,
        {
          appId: appData._id,
          action: "push",
          fields: parsed.data.fields,
        },
        source,
      );

      logger.info(
        {
          appId: appData._id,
          fields: parsed.data.fields,
          confirmPrimary: parsed.data.confirmPrimary === true,
        },
        "Pushed Google Business Profile fields",
      );

      return Response.json(null);
    }

    if (route === "settings" && request.method === "GET") {
      const { general } =
        await this.props.services.configurationService.getConfigurations(
          "general",
        );

      logger.debug(
        { appId: appData._id },
        "Returning Google Business Profile settings",
      );

      return Response.json({
        autoPushHours: appData.data?.autoPushHours ?? true,
        autoPushUrls: appData.data?.autoPushUrls ?? true,
        autoPushDescription: appData.data?.autoPushDescription ?? false,
        primaryCategory: appData.data?.primaryCategory,
        additionalCategories: appData.data?.additionalCategories ?? [],
        suggestedCategoryQuery: general.industry ?? "",
      });
    }

    if (route === "settings" && request.method === "PUT") {
      const parsed = settingsRequestSchema.safeParse(await request.json());
      if (!parsed.success) {
        logger.debug(
          { appId: appData._id, error: parsed.error.message },
          "Rejected Google Business Profile settings payload",
        );

        throw new ConnectedAppRequestError(
          "invalid_google_business_profile_request",
          { request: parsed.error.message },
          400,
        );
      }

      await this.props.update({
        data: { ...(appData.data ?? {}), ...parsed.data },
      });

      await this.emitAppEvent(
        GBP_SETTINGS_UPDATED_EVENT_TYPE,
        { appId: appData._id, settings: parsed.data },
        source,
      );

      logger.info(
        { appId: appData._id, settings: parsed.data },
        "Updated Google Business Profile settings",
      );

      return Response.json(null);
    }

    if (route === "reviews" && request.method === "GET") {
      const url = new URL(request.url);
      const take = Number(url.searchParams.get("take") ?? "10");
      const sortParam = url.searchParams.get("sort");
      const sort =
        sortParam === "highest" || sortParam === "unanswered"
          ? sortParam
          : "newest";

      const fiveStarOnly = isTruthyQueryParam(
        url.searchParams.get("fiveStarOnly"),
      );

      const withTextOnly = isTruthyQueryParam(
        url.searchParams.get("withTextOnly"),
      );

      const unansweredOnly = isTruthyQueryParam(
        url.searchParams.get("unansweredOnly"),
      );

      const all = isTruthyQueryParam(url.searchParams.get("all"));
      const refresh = isTruthyQueryParam(url.searchParams.get("refresh"));

      logger.debug(
        {
          appId: appData._id,
          take,
          sort,
          fiveStarOnly,
          withTextOnly,
          unansweredOnly,
          all,
          refresh,
        },
        "Listing Google Business Profile reviews",
      );

      return Response.json(
        await this.listReviews(appData, {
          take,
          sort,
          fiveStarOnly,
          withTextOnly,
          unansweredOnly,
          all,
          refresh,
        }),
      );
    }

    if (route === "reviews-reply" && request.method === "PUT") {
      const parsed = replyReviewRequestSchema.safeParse(await request.json());
      if (!parsed.success) {
        logger.debug(
          { appId: appData._id, error: parsed.error.message },
          "Rejected Google Business Profile review reply payload",
        );

        throw new ConnectedAppRequestError(
          "invalid_google_business_profile_request",
          { request: parsed.error.message },
          400,
        );
      }

      await this.replyToReview(appData, parsed.data, source);
      logger.info(
        { appId: appData._id, reviewId: parsed.data.reviewId },
        "Saved Google Business Profile review reply",
      );

      return Response.json(null);
    }

    if (route === "reviews-reply-delete" && request.method === "POST") {
      const parsed = deleteReviewReplyRequestSchema.safeParse(
        await request.json(),
      );

      if (!parsed.success) {
        logger.debug(
          { appId: appData._id, error: parsed.error.message },
          "Rejected Google Business Profile review reply delete payload",
        );

        throw new ConnectedAppRequestError(
          "invalid_google_business_profile_request",
          { request: parsed.error.message },
          400,
        );
      }

      await this.deleteReviewReply(appData, parsed.data.reviewId);
      logger.info(
        { appId: appData._id, reviewId: parsed.data.reviewId },
        "Deleted Google Business Profile review reply",
      );

      return Response.json(null);
    }

    if (route === "performance" && request.method === "GET") {
      const url = new URL(request.url);
      const days = url.searchParams.get("days") === "7" ? 7 : 30;
      const refresh = url.searchParams.get("refresh") === "1";
      logger.debug(
        { appId: appData._id, days, refresh },
        "Listing Google Business Profile performance",
      );

      return Response.json(
        await this.listPerformance(appData, { days, refresh }),
      );
    }

    if (route === "media" && request.method === "GET") {
      return Response.json(
        await this.listPhotos(appData, googleListPageQuery(request)),
      );
    }

    if (route === "media" && request.method === "POST") {
      const parsed = addMediaRequestSchema.safeParse(await request.json());
      if (!parsed.success) {
        logger.debug(
          { appId: appData._id, error: parsed.error.message },
          "Rejected Google Business Profile photo payload",
        );

        throw new ConnectedAppRequestError(
          "invalid_google_business_profile_request",
          { request: parsed.error.message },
          400,
        );
      }

      const photo = await this.addPhoto(appData, parsed.data);
      await this.emitAppEvent(
        GBP_PHOTO_CREATED_EVENT_TYPE,
        { appId: appData._id, photo },
        source,
      );

      logger.info(
        {
          appId: appData._id,
          category: parsed.data.category,
          name: photo.name,
        },
        "Added Google Business Profile photo",
      );

      return Response.json(photo);
    }

    if (route === "media-delete" && request.method === "POST") {
      const parsed = deleteMediaRequestSchema.safeParse(await request.json());
      if (!parsed.success) {
        logger.debug(
          { appId: appData._id, error: parsed.error.message },
          "Rejected Google Business Profile photo delete payload",
        );

        throw new ConnectedAppRequestError(
          "invalid_google_business_profile_request",
          { request: parsed.error.message },
          400,
        );
      }

      await this.deletePhoto(appData, parsed.data.name);
      await this.emitAppEvent(
        GBP_PHOTO_DELETED_EVENT_TYPE,
        { appId: appData._id, name: parsed.data.name },
        source,
      );

      logger.info(
        { appId: appData._id, name: parsed.data.name },
        "Deleted Google Business Profile photo",
      );

      return Response.json(null);
    }

    if (route === "posts" && request.method === "GET") {
      return Response.json(
        await this.listPosts(appData, googleListPageQuery(request)),
      );
    }

    if (route === "posts" && request.method === "POST") {
      const parsed = createPostRequestSchema.safeParse(await request.json());
      if (!parsed.success) {
        logger.debug(
          { appId: appData._id, error: parsed.error.message },
          "Rejected Google Business Profile post payload",
        );

        throw new ConnectedAppRequestError(
          "invalid_google_business_profile_request",
          { request: parsed.error.message },
          400,
        );
      }

      const post = await this.createPost(appData, parsed.data);
      await this.emitAppEvent(
        GBP_POST_CREATED_EVENT_TYPE,
        { appId: appData._id, post },
        source,
      );

      logger.info(
        {
          appId: appData._id,
          name: post.name,
          topicType: parsed.data.topicType,
        },
        "Created Google Business Profile post",
      );

      return Response.json(post);
    }

    if (route === "posts" && request.method === "PUT") {
      const parsed = updatePostRequestSchema.safeParse(await request.json());
      if (!parsed.success) {
        logger.debug(
          { appId: appData._id, error: parsed.error.message },
          "Rejected Google Business Profile post update payload",
        );

        throw new ConnectedAppRequestError(
          "invalid_google_business_profile_request",
          { request: parsed.error.message },
          400,
        );
      }

      const post = await this.updatePost(appData, parsed.data);
      await this.emitAppEvent(
        GBP_POST_UPDATED_EVENT_TYPE,
        { appId: appData._id, post },
        source,
      );

      logger.info(
        { appId: appData._id, name: parsed.data.name },
        "Updated Google Business Profile post",
      );

      return Response.json(post);
    }

    if (route === "posts-delete" && request.method === "POST") {
      const parsed = deletePostRequestSchema.safeParse(await request.json());
      if (!parsed.success) {
        logger.debug(
          { appId: appData._id, error: parsed.error.message },
          "Rejected Google Business Profile post delete payload",
        );

        throw new ConnectedAppRequestError(
          "invalid_google_business_profile_request",
          { request: parsed.error.message },
          400,
        );
      }

      await this.deletePost(appData, parsed.data.name);
      logger.info(
        { appId: appData._id, name: parsed.data.name },
        "Deleted Google Business Profile post",
      );

      return Response.json(null);
    }

    logger.debug(
      { appId: appData._id, route, method: request.method },
      "No Google Business Profile admin route matched",
    );

    return undefined;
  }

  public async listAITools(
    appData: ConnectedAppData,
  ): Promise<AppAIToolDefinition[]> {
    const logger = this.loggerFactory("listAITools");
    logger.debug(
      {
        appId: appData._id,
        count: GOOGLE_BUSINESS_PROFILE_AI_TOOL_DEFINITIONS.length,
      },
      "Listing Google Business Profile Avo tools",
    );

    return GOOGLE_BUSINESS_PROFILE_AI_TOOL_DEFINITIONS;
  }

  public async executeAITool(
    appData: ConnectedAppData<GoogleBusinessProfileConfiguration>,
    name: string,
    args: Record<string, unknown>,
  ): Promise<unknown> {
    const logger = this.loggerFactory("executeAITool");
    logger.debug(
      { appId: appData._id, tool: name },
      "Executing Google Business Profile Avo tool",
    );

    const result = await executeGoogleBusinessProfileAiTool(name, args, {
      appData,
      getListing: async () => ({
        locationName: appData.data?.locationName,
        title: appData.data?.title,
        autoPushHours: appData.data?.autoPushHours ?? true,
        autoPushUrls: appData.data?.autoPushUrls ?? true,
        autoPushDescription: appData.data?.autoPushDescription ?? false,
        diff: appData.data?.locationName ? await this.getDiff(appData) : [],
      }),
      listPhotos: async () =>
        (await this.listPhotos(appData, { pageSize: 50 })).items,
      listPosts: async () =>
        (await this.listPosts(appData, { pageSize: 50 })).items,
      listReviews: async () =>
        (
          await this.listReviews(appData, {
            all: true,
            refresh: true,
          })
        ).items,
      listPublicPhotos: (query, limit) => this.listPublicPhotos(query, limit),
      getPerformance: (days) => this.listPerformance(appData, { days }),
    });

    logger.debug(
      { appId: appData._id, tool: name },
      "Google Business Profile Avo tool finished",
    );

    return result;
  }

  public async getLoginUrl(appId: string): Promise<string> {
    const logger = this.loggerFactory("getLoginUrl");
    logger.debug({ appId }, "Generating Google Business Profile login URL");

    try {
      const client = this.getOAuthClient();
      const url = client.generateAuthUrl({
        access_type: accessType,
        scope: requiredScopes,
        state: appId,
        prompt: "consent",
        include_granted_scopes: true,
        redirect_uri: this.getRedirectUri(),
      });

      logger.debug({ appId }, "Generated Google Business Profile login URL");

      return url;
    } catch (error) {
      logger.error(
        { appId, error },
        "Error generating Google Business Profile login URL",
      );

      throw error;
    }
  }

  public async processRedirect(
    request: ApiRequest,
  ): Promise<ConnectedAppResponse> {
    const logger = this.loggerFactory("processRedirect");
    logger.debug(
      { url: request.url },
      "Processing Google Business Profile OAuth redirect",
    );

    try {
      const url = new URL(request.url);
      const appId = url.searchParams.get("state") as string;
      const code = url.searchParams.get("code") as string;
      const client = this.getOAuthClient();
      logger.debug(
        { appId, hasCode: !!code },
        "Extracted OAuth parameters from redirect",
      );

      if (!appId) {
        logger.error(
          { url: request.url },
          "Redirect request does not contain app ID",
        );

        throw new ConnectedAppError(
          "app_google-business-profile_admin.statusText.redirect_request_does_not_contain_app_id" satisfies GoogleBusinessProfileAdminAllKeys,
        );
      }

      if (!code) {
        logger.error(
          { appId },
          "Redirect request does not contain authorization code",
        );

        throw new ConnectedAppError(
          "app_google-business-profile_admin.statusText.redirect_request_does_not_contain_authorization_code" satisfies GoogleBusinessProfileAdminAllKeys,
        );
      }

      logger.debug({ appId }, "Exchanging authorization code for tokens");
      const tokenResponse = await client.getToken({
        code,
        redirect_uri: this.getRedirectUri(),
      });

      const tokens = tokenResponse.tokens;

      if (!tokens?.access_token || !tokens.refresh_token || !tokens.id_token) {
        logger.error(
          { appId },
          "Google Business Profile OAuth tokens are incomplete",
        );

        throw new ConnectedAppError(
          "app_google-business-profile_admin.statusText.app_was_not_authorized_properly" satisfies GoogleBusinessProfileAdminAllKeys,
        );
      }

      if (!requiredScopes.every((scope) => !!tokens.scope?.includes(scope))) {
        logger.error(
          { appId, scope: tokens.scope },
          "Google Business Profile OAuth is missing required scopes",
        );

        throw new ConnectedAppError(
          "app_google-business-profile_admin.statusText.app_was_not_given_required_scopes" satisfies GoogleBusinessProfileAdminAllKeys,
        );
      }

      logger.debug({ appId }, "Verifying Google Business Profile ID token");
      const ticket = await client.verifyIdToken({ idToken: tokens.id_token });
      const email = ticket.getPayload()?.email;
      if (!email) {
        logger.error(
          { appId },
          "Failed to read email from Google Business Profile ID token",
        );

        throw new ConnectedAppError(
          "app_google-business-profile_admin.statusText.failed_to_get_user_email" satisfies GoogleBusinessProfileAdminAllKeys,
        );
      }

      logger.info(
        { appId },
        "Google Business Profile OAuth redirect succeeded",
      );

      return {
        appId,
        token: {
          ...tokens,
          access_token: encrypt(tokens.access_token),
          refresh_token: encrypt(tokens.refresh_token),
        },
        account: { username: email },
      };
    } catch (error: any) {
      logger.error(
        { url: request.url, error: error?.message || error?.toString() },
        "Error processing Google Business Profile OAuth redirect",
      );

      throw error;
    }
  }

  public async afterOAuthConnected(
    appData: ConnectedAppData<GoogleBusinessProfileConfiguration>,
  ): Promise<void> {
    const logger = this.loggerFactory("afterOAuthConnected");
    logger.debug(
      {
        appId: appData._id,
        status: appData.status,
        hasLocation: !!appData.data?.locationName,
      },
      "Running afterOAuthConnected",
    );

    if (appData.data?.locationName) {
      logger.info(
        { appId: appData._id, locationName: appData.data.locationName },
        "Location already selected; scheduling reviews refresh",
      );

      await this.scheduleReviewsRefresh(appData._id);
      return;
    }

    logger.info(
      { appId: appData._id },
      "OAuth complete; setting pending until a location is selected",
    );

    await this.props.update({
      status: "pending",
      statusText: REQUIRES_LOCATION,
      data: {
        ...(appData.data ?? {}),
        autoPushHours: appData.data?.autoPushHours ?? true,
        autoPushUrls: appData.data?.autoPushUrls ?? true,
        autoPushDescription: appData.data?.autoPushDescription ?? false,
      },
    });
  }

  public async onEvent(
    appData: ConnectedAppData<GoogleBusinessProfileConfiguration>,
    envelope: EventEnvelope,
  ): Promise<void> {
    const logger = this.loggerFactory("onEvent");
    logger.debug(
      {
        appId: appData._id,
        eventType: envelope.type,
        eventId: envelope.id,
        actor: envelope.source?.actor,
        status: appData.status,
      },
      "Google Business Profile received event",
    );

    if (appData.status !== "connected" || !appData.data?.locationName) {
      logger.debug(
        { appId: appData._id, status: appData.status },
        "Google Business Profile is not ready; skipping event",
      );

      return;
    }

    if (envelope.source.actor !== "member") {
      logger.debug(
        { appId: appData._id, actor: envelope.source.actor },
        "Skipping Google Business Profile auto-push for a non-member event",
      );

      return;
    }

    try {
      if (envelope.type === SETTINGS_UPDATED_EVENT_TYPE) {
        const payload = envelope.payload as SettingsUpdatedPayload;
        if (
          (payload.key === "schedule" || payload.key === "general") &&
          appData.data.autoPushHours !== false
        ) {
          await this.pushFields(appData, [
            "regularHours",
            "specialHours",
            "phone",
          ]);

          logger.info(
            { appId: appData._id, key: payload.key },
            "Auto-pushed Google hours and phone",
          );
        } else if (
          (payload.key === "schedule" || payload.key === "general") &&
          appData.data.autoPushHours === false
        ) {
          logger.info(
            { appId: appData._id, key: payload.key },
            "Skipped Google hours auto-push because it is turned off",
          );
        }

        if (payload.key === "brand" && appData.data.autoPushDescription) {
          await this.pushFields(appData, ["description"]);
          logger.info(
            { appId: appData._id },
            "Auto-pushed Google business description",
          );
        }

        if (payload.key === "brand" && appData.data.autoPushUrls !== false) {
          await this.pushFields(appData, ["website", "appointmentUrl"]);
          logger.info(
            { appId: appData._id },
            "Auto-pushed Google website and appointment links",
          );
        } else if (
          payload.key === "brand" &&
          appData.data.autoPushUrls === false &&
          !appData.data.autoPushDescription
        ) {
          logger.info(
            { appId: appData._id },
            "Skipped Google brand auto-push because description and links are turned off",
          );
        }

        if (
          payload.key !== "schedule" &&
          payload.key !== "general" &&
          payload.key !== "brand"
        ) {
          logger.debug(
            { appId: appData._id, key: payload.key },
            "No Google Business Profile auto-push matched this settings update",
          );
        }

        return;
      }

      if (envelope.type === SCHEDULE_CHANGED_EVENT_TYPE) {
        const payload = envelope.payload as ScheduleChangedPayload;
        if (payload.memberIds?.length) {
          logger.debug(
            { appId: appData._id },
            "Skipping Google hours auto-push for a member-scoped schedule change",
          );

          return;
        }

        if (appData.data.autoPushHours === false) {
          logger.info(
            { appId: appData._id },
            "Skipped Google hours auto-push because it is turned off",
          );

          return;
        }

        await this.pushFields(appData, ["regularHours", "specialHours"]);
        logger.info(
          { appId: appData._id },
          "Auto-pushed Google hours after a company schedule change",
        );

        return;
      }

      if (envelope.type === ORGANIZATION_DOMAIN_CHANGED_EVENT_TYPE) {
        if (appData.data.autoPushUrls === false) {
          logger.info(
            { appId: appData._id },
            "Skipped Google website auto-push because it is turned off",
          );

          return;
        }

        await this.pushFields(appData, ["website", "appointmentUrl"]);
        logger.info(
          { appId: appData._id },
          "Auto-pushed Google website and appointment links after a domain change",
        );

        return;
      }

      logger.debug(
        { appId: appData._id, eventType: envelope.type },
        "No Google Business Profile auto-push matched this event",
      );
    } catch (error) {
      logger.error(
        { appId: appData._id, eventType: envelope.type, error },
        "Google Business Profile auto-push failed",
      );

      await this.props.update({
        statusText:
          "app_google-business-profile_admin.statusText.failed_to_sync" satisfies GoogleBusinessProfileAdminAllKeys,
      });
    }
  }

  public async processJob(
    appData: ConnectedAppData<GoogleBusinessProfileConfiguration>,
    jobData: AppJobRequest<{ type?: string }>,
  ): Promise<void> {
    const logger = this.loggerFactory("processJob");
    if (jobData.type !== "app") {
      logger.debug(
        { appId: appData._id, type: jobData.type },
        "Skipping Google Business Profile job with unexpected type",
      );

      return;
    }

    if (jobData.payload?.type !== GBP_REVIEWS_REFRESH_JOB_TYPE) {
      logger.debug(
        { appId: appData._id, payloadType: jobData.payload?.type },
        "Skipping Google Business Profile job with unexpected payload",
      );

      return;
    }

    if (!appData.data?.locationName) {
      logger.debug(
        { appId: appData._id },
        "Skipping Google reviews refresh because no location is selected",
      );

      return;
    }

    logger.debug(
      { appId: appData._id },
      "Refreshing Google Business Profile reviews",
    );

    await this.refreshReviews(appData);
    const latest = (await this.reloadAppData(appData._id)) ?? appData;
    await this.refreshPerformanceIfStale(latest);
    const afterPerformance = (await this.reloadAppData(appData._id)) ?? latest;
    await this.refreshPostSnapshot(afterPerformance);
    const afterPosts =
      (await this.reloadAppData(appData._id)) ?? afterPerformance;

    await this.refreshListingSnapshot(afterPosts);
    logger.debug(
      { appId: appData._id },
      "Google Business Profile scheduled refresh finished",
    );
  }

  public async listReviews(
    appData: ConnectedAppData<GoogleBusinessProfileConfiguration>,
    query: ListGoogleReviewsQuery = {},
  ): Promise<{
    items: GbpReviewItem[];
    summary: { averageRating: number; reviewCount: number };
    mapsUri?: string;
    reviewLink?: string;
    unavailableReason?: string;
    fetchedAt?: string;
  }> {
    const logger = this.loggerFactory("listReviews");
    logger.debug(
      {
        appId: appData._id,
        take: query.take,
        sort: query.sort,
        fiveStarOnly: query.fiveStarOnly,
        withTextOnly: query.withTextOnly,
      },
      "Listing Google Business Profile reviews",
    );

    const fetchedAt = appData.data?.reviewsFetchedAt
      ? Date.parse(appData.data.reviewsFetchedAt)
      : 0;

    const stale =
      !fetchedAt ||
      Date.now() - fetchedAt > GBP_REVIEWS_CACHE_TTL_SECONDS * 1000;

    const missingMedia = storedReviewsMissingMedia(appData.data?.reviews);

    if (query.refresh || stale || missingMedia) {
      logger.debug(
        {
          appId: appData._id,
          fetchedAt: appData.data?.reviewsFetchedAt,
          refresh: query.refresh === true,
          missingMedia,
        },
        query.refresh
          ? "Refreshing Google reviews from Google"
          : missingMedia
            ? "Refreshing Google reviews to backfill avatars and photos"
            : "Google reviews cache is stale; refreshing",
      );

      await this.refreshReviews(appData, {
        throwOnError: query.refresh === true,
      });

      const latest = await this.reloadAppData(appData._id);
      appData = latest ?? appData;
    }

    appData = await this.ensureLocationMetadata(appData);

    const listed = selectGoogleReviews(appData.data?.reviews ?? [], query).map(
      (item) => ({
        ...item,
        permalink: item.permalink || appData.data?.mapsUri,
      }),
    );

    logger.debug(
      {
        appId: appData._id,
        count: listed.length,
        unavailableReason: appData.data?.reviewsUnavailableReason,
      },
      "Listed Google Business Profile reviews",
    );

    return {
      items: listed,
      summary: appData.data?.reviewSummary ?? {
        averageRating: 0,
        reviewCount: 0,
      },
      mapsUri: appData.data?.mapsUri,
      reviewLink: googleReviewLinkArguments(appData.data).reviewLink,
      unavailableReason: appData.data?.reviewsUnavailableReason,
      fetchedAt: appData.data?.reviewsFetchedAt,
    };
  }

  public async getReview(
    appData: ConnectedAppData<GoogleBusinessProfileConfiguration>,
    reviewId: string,
  ) {
    const logger = this.loggerFactory("getReview");
    const latest = (await this.reloadAppData(appData._id)) ?? appData;
    const location = this.requireLocation(latest);
    logger.debug(
      { appId: latest._id, reviewId },
      "Fetching Google Business Profile review",
    );

    const client = await this.getApiClient(latest);
    const review = await client.getReview(location.locationName, reviewId);
    logger.debug(
      { appId: latest._id, reviewId, found: Boolean(review) },
      "Fetched Google Business Profile review",
    );

    return review;
  }

  public async getDemoArguments(
    appData: ConnectedAppData<GoogleBusinessProfileConfiguration>,
  ): Promise<DemoArguments> {
    const latest = await this.ensureLocationMetadata(appData);
    return googleReviewLinkArguments(latest.data, { demo: true });
  }

  public async getTemplateArguments(
    app: ConnectedAppData<GoogleBusinessProfileConfiguration>,
    _context: TemplateArgumentsContext,
  ): Promise<Record<string, unknown>> {
    const latest = await this.ensureLocationMetadata(app);
    return googleReviewLinkArguments(latest.data);
  }

  public async providePageSeoDemoArguments(
    appData: ConnectedAppData<GoogleBusinessProfileConfiguration>,
  ): Promise<PageSeoArguments | undefined> {
    if (appData.status !== "connected") return undefined;

    const latest = await this.ensureLocationMetadata(appData);
    return googleReviewLinkArguments(latest.data, { demo: true });
  }

  public async providePageSeoArguments(
    appData: ConnectedAppData<GoogleBusinessProfileConfiguration>,
    _page: Page,
    _params: Record<string, string>,
  ): Promise<PageSeoArguments | undefined> {
    if (appData.status !== "connected") return undefined;

    const latest = await this.ensureLocationMetadata(appData);
    const args = googleReviewLinkArguments(latest.data);
    return args.reviewLink ? args : undefined;
  }

  public async replyToReview(
    appData: ConnectedAppData<GoogleBusinessProfileConfiguration>,
    input: { reviewId: string; comment: string },
    source: EventSource = { actor: "member" },
  ) {
    const logger = this.loggerFactory("replyToReview");
    const location = this.requireLocation(appData);
    const reviewId = reviewResourceId({ reviewId: input.reviewId });
    const review = (appData.data?.reviews ?? []).find(
      (item) => item.id === input.reviewId || item.reviewId === input.reviewId,
    );

    const edited = Boolean(review?.reply?.trim());
    logger.debug(
      { appId: appData._id, reviewId, edited },
      "Saving Google Business Profile review reply",
    );

    const client = await this.getApiClient(appData);
    await client.updateReviewReply(
      location.accountName,
      location.locationName,
      reviewId,
      input.comment,
    );

    await this.emitAppEvent(
      edited
        ? GBP_REVIEW_REPLY_UPDATED_EVENT_TYPE
        : GBP_REVIEW_REPLIED_EVENT_TYPE,
      {
        appId: appData._id,
        reviewId: input.reviewId,
        comment: input.comment,
        review,
      },
      source,
    );

    await this.refreshReviews(appData);
  }

  public async deleteReviewReply(
    appData: ConnectedAppData<GoogleBusinessProfileConfiguration>,
    reviewIdInput: string,
  ) {
    const logger = this.loggerFactory("deleteReviewReply");
    const location = this.requireLocation(appData);
    const reviewId = reviewResourceId({ reviewId: reviewIdInput });
    logger.debug(
      { appId: appData._id, reviewId },
      "Deleting Google Business Profile review reply",
    );

    const client = await this.getApiClient(appData);
    await client.deleteReviewReply(
      location.accountName,
      location.locationName,
      reviewId,
    );

    await this.refreshReviews(appData);
  }

  private async refreshPostSnapshot(
    appData: ConnectedAppData<GoogleBusinessProfileConfiguration>,
  ) {
    const logger = this.loggerFactory("refreshPostSnapshot");
    if (!appData.data?.accountName || !appData.data.locationName) {
      logger.debug(
        { appId: appData._id },
        "Skipping Google post snapshot because no location is selected",
      );

      return;
    }

    try {
      const posts = await this.listPosts(appData, { pageSize: 50 });
      const photos = await this.listPhotos(appData, { pageSize: 100 });
      const latestPostAt = posts.items
        .map((post) => post.createTime)
        .filter((value): value is string => Boolean(value))
        .sort()
        .at(-1);

      const fetchedAt = new Date().toISOString();
      const saved = await updateLocationData(this.props, appData, {
        lastPostAt: latestPostAt ?? null,
        lastPostsFetchedAt: fetchedAt,
        lastPostsUnavailableReason: undefined,
        photoCount: photos.items.length,
      });

      if (!saved) return;

      await this.emitAppEvent(GBP_POSTS_UPDATED_EVENT_TYPE, {
        appId: appData._id,
        posts: posts.items,
        photos: photos.items,
        lastPostAt: latestPostAt ?? null,
        photoCount: photos.items.length,
        fetchedAt,
      });

      logger.debug(
        {
          appId: appData._id,
          lastPostAt: latestPostAt ?? null,
          photoCount: photos.items.length,
        },
        "Google Business Profile post snapshot refreshed",
      );
    } catch (error) {
      if (error instanceof GoogleAuthorizationExpiredError) {
        await this.markAuthorizationExpired(appData);
        return;
      }

      logger.error(
        { appId: appData._id, error },
        "Failed to refresh Google Business Profile post snapshot",
      );

      await updateLocationData(this.props, appData, {
        lastPostsUnavailableReason: "unavailable",
      });
    }
  }

  private async refreshListingSnapshot(
    appData: ConnectedAppData<GoogleBusinessProfileConfiguration>,
  ) {
    const logger = this.loggerFactory("refreshListingSnapshot");
    if (!appData.data?.locationName) {
      logger.debug(
        { appId: appData._id },
        "Skipping Google listing snapshot because no location is selected",
      );

      return;
    }

    try {
      const diff = await this.getDiff(appData);
      await this.emitAppEvent(GBP_LISTING_UPDATED_EVENT_TYPE, {
        appId: appData._id,
        diff,
      });

      logger.debug(
        { appId: appData._id, rows: diff.length },
        "Google Business Profile listing snapshot refreshed",
      );
    } catch (error) {
      if (error instanceof GoogleAuthorizationExpiredError) {
        await this.markAuthorizationExpired(appData);
        return;
      }

      logger.error(
        { appId: appData._id, error },
        "Failed to refresh Google Business Profile listing snapshot",
      );
    }
  }

  private async emitAppEvent(
    type: string,
    payload: unknown,
    source: EventSource = systemEventSource,
  ) {
    const logger = this.loggerFactory("emitAppEvent");
    try {
      await this.props.services.eventService.emit(type, payload, source);
    } catch (error) {
      logger.error(
        { type, error },
        "Failed to emit Google Business Profile event",
      );
    }
  }

  private async reloadAppData(appId: string) {
    const logger = this.loggerFactory("reloadAppData");
    const [data] = await this.props.services.connectedAppsService.getAppsData([
      appId,
    ]);

    if (!data) {
      logger.debug({ appId }, "Google Business Profile app data was not found");
    }

    return data as
      | ConnectedAppData<GoogleBusinessProfileConfiguration>
      | undefined;
  }

  private async listLocations(
    appData: ConnectedAppData<GoogleBusinessProfileConfiguration>,
  ): Promise<GbpLocationListItem[]> {
    const logger = this.loggerFactory("listLocations");
    logger.debug(
      { appId: appData._id },
      "Listing Google Business Profile locations",
    );

    const client = await this.getApiClient(appData);
    const listed = await client.listLocations(
      GBP_ALL_ACCOUNTS_PARENT,
      "name,title,storefrontAddress",
    );

    logger.debug(
      { appId: appData._id, count: listed.length },
      "Listed Google Business Profile locations for the signed-in user",
    );

    const accounts = await client.listAccounts();
    logger.debug(
      { appId: appData._id, accounts: accounts.length },
      "Listed Google Business Profile accounts",
    );

    const accountByLocation = await this.mapLocationsToAccounts(
      client,
      accounts,
    );

    const locations: GbpLocationListItem[] = [];
    const seen = new Set<string>();

    for (const location of listed) {
      if (!location.name) continue;

      const locationName = performanceLocationName(location.name);
      if (seen.has(locationName)) continue;

      seen.add(locationName);

      const accountName =
        accountByLocation.get(locationName) ??
        (await this.resolveLocationAccount(client, accounts, locationName));

      if (!accountName) {
        logger.debug(
          { appId: appData._id, locationName },
          "Skipping Google Business Profile location without an accessible account",
        );

        continue;
      }

      const address = storefrontToPostalAddress(location.storefrontAddress);
      locations.push({
        accountName,
        locationName,
        title: location.title || locationName,
        address: address
          ? [address.streetAddress, address.addressLocality]
              .filter(Boolean)
              .join(", ")
          : undefined,
      });
    }

    logger.info(
      { appId: appData._id, count: locations.length },
      "Listed Google Business Profile locations",
    );

    return locations;
  }

  private async mapLocationsToAccounts(
    client: GoogleBusinessProfileClient,
    accounts: Array<{ name: string; type?: string }>,
  ) {
    const accountByLocation = new Map<string, string>();
    const ordered = [...accounts].sort((left, right) => {
      const rank = (type?: string) => (type === "PERSONAL" ? 1 : 0);
      return rank(left.type) - rank(right.type);
    });

    for (const account of ordered) {
      const listed = await client.listLocations(account.name, "name");
      for (const location of listed) {
        if (!location.name) continue;

        const locationName = performanceLocationName(location.name);
        if (!accountByLocation.has(locationName)) {
          accountByLocation.set(locationName, account.name);
        }
      }
    }

    return accountByLocation;
  }

  private async resolveLocationAccount(
    client: GoogleBusinessProfileClient,
    accounts: Array<{ name: string; type?: string }>,
    locationName: string,
  ) {
    const ordered = [...accounts].sort((left, right) => {
      const rank = (type?: string) => (type === "PERSONAL" ? 1 : 0);
      return rank(left.type) - rank(right.type);
    });

    for (const account of ordered) {
      if (await client.hasAccountLocation(account.name, locationName)) {
        return account.name;
      }
    }

    return ordered[0]?.name;
  }

  private async saveLocation(
    appData: ConnectedAppData<GoogleBusinessProfileConfiguration>,
    location: GbpLocationListItem,
  ) {
    const logger = this.loggerFactory("saveLocation");
    logger.debug(
      {
        appId: appData._id,
        locationName: location.locationName,
      },
      "Saving Google Business Profile location",
    );

    const client = await this.getApiClient(appData);
    const details = await client.getLocation(
      location.locationName,
      GBP_LOCATION_READ_MASK,
    );

    logger.debug(
      {
        appId: appData._id,
        locationName: location.locationName,
        title: details.title || location.title,
      },
      "Loaded Google Business Profile location details",
    );

    const categories = categoriesFromLocation(details);
    const locationData = dataForSelectedLocation(
      appData.data,
      location.locationName,
    );

    await this.props.update({
      data: {
        ...locationData,
        accountName: location.accountName,
        locationName: location.locationName,
        title: details.title || location.title,
        mapsUri: details.metadata?.mapsUri ?? locationData.mapsUri,
        placeId: details.metadata?.placeId ?? locationData.placeId,
        locationMetadataCheckedAt: new Date().toISOString(),
        primaryCategory:
          locationData.primaryCategory ?? categories.primaryCategory,
        additionalCategories:
          locationData.additionalCategories ?? categories.additionalCategories,
        autoPushHours: appData.data?.autoPushHours ?? true,
        autoPushUrls: appData.data?.autoPushUrls ?? true,
      },
      account: {
        username:
          (appData.account as { username?: string } | undefined)?.username ??
          "",
        additional: details.title || location.title,
      },
      status: "connected",
      statusText:
        "app_google-business-profile_admin.statusText.successfully_set_up" satisfies GoogleBusinessProfileAdminAllKeys,
    });

    logger.debug(
      { appId: appData._id },
      "Scheduling Google reviews refresh after location save",
    );

    await this.scheduleReviewsRefresh(appData._id);
    const latest = (await this.reloadAppData(appData._id)) ?? appData;
    await this.refreshReviews(latest);
    const withReviews = (await this.reloadAppData(appData._id)) ?? latest;
    await this.refreshPerformance(withReviews);
    logger.info(
      {
        appId: appData._id,
        locationName: location.locationName,
        title: details.title || location.title,
      },
      "Google Business Profile location saved",
    );
  }

  private async ensureLocationMetadata(
    appData: ConnectedAppData<GoogleBusinessProfileConfiguration>,
  ) {
    const checkedAt = Date.parse(appData.data?.locationMetadataCheckedAt ?? "");
    if (
      appData.data?.placeId ||
      !appData.data?.locationName ||
      (Number.isFinite(checkedAt) && Date.now() - checkedAt < 60 * 60 * 1000)
    ) {
      return appData;
    }

    const logger = this.loggerFactory("ensureLocationMetadata");

    try {
      const client = await this.getApiClient(appData);
      const details = await client.getLocation(
        appData.data.locationName,
        GBP_LOCATION_READ_MASK,
      );

      await this.persistLocationMetadata(appData, details);
      return (await this.reloadAppData(appData._id)) ?? appData;
    } catch (error) {
      logger.warn(
        { appId: appData._id, error },
        "Failed to load Google location metadata for review link",
      );

      await updateLocationData(this.props, appData, {
        locationMetadataCheckedAt: new Date().toISOString(),
      });

      return appData;
    }
  }

  private async persistLocationMetadata(
    appData: ConnectedAppData<GoogleBusinessProfileConfiguration>,
    location: GoogleLocation,
  ) {
    const placeId = location.metadata?.placeId;
    const mapsUri = location.metadata?.mapsUri;
    await updateLocationData(this.props, appData, {
      ...(placeId ? { placeId } : {}),
      ...(mapsUri ? { mapsUri } : {}),
      locationMetadataCheckedAt: new Date().toISOString(),
    });
  }

  private async listCategories(
    appData: ConnectedAppData<GoogleBusinessProfileConfiguration>,
  ) {
    const logger = this.loggerFactory("listCategories");
    const { general, brand } =
      await this.props.services.configurationService.getConfigurations(
        "general",
        "brand",
      );

    const regionCode = general.country || "US";
    const languageCode = brand.language?.slice(0, 2) || "en";
    logger.debug(
      { appId: appData._id, regionCode, languageCode },
      "Listing Google Business Profile categories",
    );

    const cacheKey = gbpCategoriesCacheKey(regionCode, languageCode);
    const now = Date.now();
    const memory = gbpCategoryMemoryCache.get(cacheKey);
    const cached =
      memory && memory.expiresAt > now
        ? memory.categories
        : await this.readCategoryCache(cacheKey);

    if (cached) {
      if (!memory || memory.expiresAt <= now) {
        gbpCategoryMemoryCache.set(cacheKey, {
          expiresAt: now + GBP_CATEGORIES_CACHE_TTL_SECONDS * 1000,
          categories: cached,
        });
      }

      logger.debug(
        {
          appId: appData._id,
          regionCode,
          languageCode,
          count: cached.length,
          source: memory && memory.expiresAt > now ? "memory" : "redis",
        },
        "Listed Google Business Profile categories from cache",
      );

      return mergeGbpCategories(
        cached,
        appData.data?.primaryCategory,
        appData.data?.additionalCategories,
      );
    }

    const client = await this.getApiClient(appData);
    const categories = await client.listCategories({
      regionCode,
      languageCode,
    });

    gbpCategoryMemoryCache.set(cacheKey, {
      expiresAt: now + GBP_CATEGORIES_CACHE_TTL_SECONDS * 1000,
      categories,
    });

    await this.writeCategoryCache(cacheKey, categories);

    logger.debug(
      { appId: appData._id, count: categories.length },
      "Listed Google Business Profile categories",
    );

    return mergeGbpCategories(
      categories,
      appData.data?.primaryCategory,
      appData.data?.additionalCategories,
    );
  }

  private async readCategoryCache(cacheKey: string) {
    try {
      return parseGbpCategoriesCache(
        (await this.props.services.redisClient.get(cacheKey)) ?? null,
      );
    } catch (error) {
      this.loggerFactory("readCategoryCache").warn(
        { error, cacheKey },
        "Failed to read Google Business Profile category cache",
      );

      return undefined;
    }
  }

  private async writeCategoryCache(
    cacheKey: string,
    categories: GbpCategory[],
  ) {
    try {
      await this.props.services.redisClient.setex(
        cacheKey,
        GBP_CATEGORIES_CACHE_TTL_SECONDS,
        JSON.stringify(categories),
      );
    } catch (error) {
      this.loggerFactory("writeCategoryCache").warn(
        { error, cacheKey, count: categories.length },
        "Failed to cache Google Business Profile categories",
      );
    }
  }

  private async getDiff(
    appData: ConnectedAppData<GoogleBusinessProfileConfiguration>,
  ) {
    const logger = this.loggerFactory("getDiff");
    if (!appData.data?.locationName) {
      logger.debug(
        { appId: appData._id },
        "Skipping Google Business Profile diff because no location is selected",
      );

      return [];
    }

    const snapshot = await this.loadSnapshot(appData);
    const diff = buildListingDiff(snapshot);
    logger.debug(
      { appId: appData._id, rows: diff.length },
      "Built Google Business Profile listing diff",
    );

    return diff;
  }

  private async loadSnapshot(
    appData: ConnectedAppData<GoogleBusinessProfileConfiguration>,
  ) {
    const logger = this.loggerFactory("loadSnapshot");
    logger.debug(
      { appId: appData._id, locationName: appData.data?.locationName },
      "Loading Google Business Profile listing snapshot",
    );

    const client = await this.getApiClient(appData);
    const location = await client.getLocation(
      appData.data!.locationName!,
      GBP_LOCATION_READ_MASK,
    );

    await this.persistLocationMetadata(appData, location);

    const { general, brand, schedule } =
      await this.props.services.configurationService.getConfigurations(
        "general",
        "brand",
        "schedule",
      );

    const organization =
      await this.props.services.organizationService.getOrganization();

    const websiteUrl = organization ? getWebsiteUrl(organization) : "";

    const bookingUrl =
      (websiteUrl &&
        (await this.props.services.pagesService.findBookingUrl(websiteUrl))) ||
      websiteUrl;

    let appointmentUrl: string | undefined;

    try {
      const links = await client.listPlaceActionLinks(
        appData.data!.locationName!,
      );

      appointmentUrl = links.find(
        (link) => link.placeActionType === "APPOINTMENT",
      )?.uri;
    } catch (error) {
      logger.warn(
        { appId: appData._id, error },
        "Google Place Actions links are unavailable",
      );
    }

    const weekly = await this.getWeeklyScheduleApp();
    const specialHours = await this.buildSpecialHours(schedule.schedule);
    logger.debug(
      {
        appId: appData._id,
        hasAppointmentUrl: !!appointmentUrl,
        weeklyScheduleInstalled: !!weekly,
      },
      "Loaded Google Business Profile listing snapshot",
    );

    return {
      general,
      brand,
      schedule,
      websiteUrl,
      bookingUrl,
      categories: {
        primaryCategory: appData.data?.primaryCategory,
        additionalCategories: appData.data?.additionalCategories,
      },
      specialHours,
      location,
      appointmentUrl,
      weeklyScheduleInstalled: !!weekly,
    };
  }

  private async importFields(
    appData: ConnectedAppData<GoogleBusinessProfileConfiguration>,
    fields: ListingField[],
  ) {
    const logger = this.loggerFactory("importFields");
    logger.info(
      { appId: appData._id, fields },
      "Importing Google Business Profile fields into Hacado",
    );

    const snapshot = await this.loadSnapshot(appData);
    logger.debug(
      { appId: appData._id, locationName: snapshot.location.name },
      "Loaded Google listing snapshot for import",
    );

    const { location } = snapshot;
    const general = { ...snapshot.general };
    const brand = { ...snapshot.brand };
    let schedule = snapshot.schedule.schedule;

    if (fields.includes("name") && location.title) {
      general.name = location.title;
    }

    if (fields.includes("phone")) {
      general.phone = location.phoneNumbers?.primaryPhone;
    }

    if (fields.includes("address")) {
      general.address = storefrontToPostalAddress(location.storefrontAddress);
    }

    if (fields.includes("description") && location.profile?.description) {
      brand.description = location.profile.description;
    }

    if (fields.includes("regularHours")) {
      schedule = regularHoursToSchedule(location.regularHours);
    }

    if (
      fields.includes("name") ||
      fields.includes("phone") ||
      fields.includes("address")
    ) {
      await this.props.services.configurationService.setConfiguration(
        "general",
        general,
        systemEventSource,
      );
    }

    if (fields.includes("description")) {
      await this.props.services.configurationService.setConfiguration(
        "brand",
        brand,
        systemEventSource,
      );
    }

    if (fields.includes("regularHours")) {
      await this.props.services.configurationService.setConfiguration(
        "schedule",
        { schedule },
        systemEventSource,
      );
    }

    if (fields.includes("categories")) {
      const categories = categoriesFromLocation(location);
      await this.props.update({
        data: {
          ...(appData.data ?? {}),
          primaryCategory: categories.primaryCategory,
          additionalCategories: categories.additionalCategories,
        },
      });
    }

    if (fields.includes("specialHours")) {
      await this.importSpecialHours(location);
    }

    logger.info(
      { appId: appData._id, fields },
      "Imported Google Business Profile fields into Hacado",
    );
  }

  private async pushFields(
    appData: ConnectedAppData<GoogleBusinessProfileConfiguration>,
    fields: ListingField[],
  ) {
    const logger = this.loggerFactory("pushFields");
    if (!appData.data?.locationName) {
      logger.debug(
        { appId: appData._id, fields },
        "Skipping Google Business Profile push because no location is selected",
      );

      return;
    }

    logger.info(
      { appId: appData._id, fields, locationName: appData.data.locationName },
      "Pushing fields to Google Business Profile",
    );

    const snapshot = await this.loadSnapshot(appData);
    const client = await this.getApiClient(appData);
    const body: Record<string, unknown> = {};
    const masks: string[] = [];

    if (fields.includes("name")) {
      body.title = snapshot.general.name;
      masks.push("title");
    }

    if (fields.includes("phone")) {
      body.phoneNumbers = { primaryPhone: snapshot.general.phone };
      masks.push("phoneNumbers");
    }

    if (fields.includes("address")) {
      body.storefrontAddress = postalAddressToStorefront(
        snapshot.general.address,
        snapshot.general.country,
      );

      masks.push("storefrontAddress");
    }

    if (fields.includes("description")) {
      body.profile = {
        description: sanitizeGbpDescription(snapshot.brand.description),
      };

      masks.push("profile.description");
    }

    if (fields.includes("website")) {
      body.websiteUri = snapshot.websiteUrl;
      masks.push("websiteUri");
    }

    if (fields.includes("categories") && appData.data.primaryCategory) {
      body.categories = {
        primaryCategory: appData.data.primaryCategory,
        additionalCategories: appData.data.additionalCategories ?? [],
      };

      masks.push("categories");
    } else if (fields.includes("categories")) {
      logger.debug(
        { appId: appData._id },
        "Skipping Google categories push because no primary category is set",
      );
    }

    if (fields.includes("regularHours")) {
      body.regularHours = scheduleToRegularHours(snapshot.schedule.schedule);
      masks.push("regularHours");
    }

    if (fields.includes("specialHours") && snapshot.weeklyScheduleInstalled) {
      body.specialHours = snapshot.specialHours;
      masks.push("specialHours");
    } else if (fields.includes("specialHours")) {
      logger.debug(
        { appId: appData._id },
        "Skipping Google special hours push because weekly schedule is not installed",
      );
    }

    if (masks.length) {
      logger.debug(
        { appId: appData._id, masks },
        "Patching Google Business Profile location fields",
      );

      await client.patchLocation(
        appData.data.locationName,
        masks.join(","),
        body,
      );
    } else {
      logger.debug(
        { appId: appData._id, fields },
        "No Google Business Profile location fields to patch",
      );
    }

    if (fields.includes("appointmentUrl") && snapshot.bookingUrl) {
      logger.debug(
        { appId: appData._id },
        "Upserting Google Business Profile appointment link",
      );

      await client.upsertAppointmentLink(
        appData.data.locationName,
        snapshot.bookingUrl,
      );
    } else if (fields.includes("appointmentUrl")) {
      logger.debug(
        { appId: appData._id },
        "Skipping Google appointment link push because no booking URL is available",
      );
    }

    logger.info(
      { appId: appData._id, fields, masks },
      "Pushed fields to Google Business Profile",
    );
  }

  private async buildSpecialHours(defaultSchedule: Schedule | undefined) {
    const logger = this.loggerFactory("buildSpecialHours");
    const weekly = await this.getWeeklyScheduleApp();
    if (!weekly) {
      logger.debug(
        "Skipping Google special hours because weekly schedule is not installed",
      );

      return { specialHourPeriods: [] };
    }

    const start = DateTime.utc().startOf("day");
    const end = start.plus({ days: GBP_SPECIAL_HOURS_LOOKAHEAD_DAYS });
    const overrides = await weekly.service.getSchedule(
      weekly.appData,
      start.toJSDate(),
      end.toJSDate(),
    );

    const dates: { date: string; weekDay: ScheduleWeekDay }[] = [];
    const resolved: Record<
      string,
      { shifts: { start: string; end: string }[]; source: string }
    > = {};

    for (let day = start; day <= end; day = day.plus({ days: 1 })) {
      const date = day.toISODate()!;
      const weekDay = day.weekday as ScheduleWeekDay;
      dates.push({ date, weekDay });
      if (overrides[date]) {
        resolved[date] = {
          shifts: overrides[date]!,
          source: overrides[date]!.length === 0 ? "holiday" : "company",
        };
      }
    }

    const specialHours = specialHoursFromResolvedDays({
      dates,
      defaultSchedule,
      resolved,
    });

    logger.debug(
      {
        days: dates.length,
        overrides: Object.keys(resolved).length,
        periods: specialHours.specialHourPeriods?.length ?? 0,
      },
      "Built Google Business Profile special hours",
    );

    return specialHours;
  }

  private async importSpecialHours(location: GoogleLocation) {
    const logger = this.loggerFactory("importSpecialHours");
    const weekly = await this.getWeeklyScheduleApp();
    if (!weekly) {
      logger.debug(
        "Skipping Google special hours import because weekly schedule is not installed",
      );

      return;
    }

    const imported = specialHoursToImportedDays(location.specialHours);
    logger.debug(
      { days: imported.length },
      "Importing Google special hours into weekly schedule",
    );

    const byWeek = new Map<number, typeof imported>();
    for (const day of imported) {
      const week = getWeekIdentifier(
        DateTime.fromISO(day.date, { zone: "utc" }),
      );

      const list = byWeek.get(week) ?? [];
      list.push(day);
      byWeek.set(week, list);
    }

    const db = await this.props.getDbConnection();
    const collection = db.collection<ScheduleExceptionEntity>(
      WEEKLY_SCHEDULE_EXCEPTIONS_COLLECTION_NAME,
    );

    for (const [week, days] of byWeek) {
      const { startDate, endDate } = weekToDateRange(week);
      const filter = {
        organizationId: this.props.organizationId,
        appId: weekly.appData._id,
        scope: "company" as const,
        startDate,
        endDate,
      };

      const existing = await collection.findOne(filter);
      const holidays = new Set<ScheduleWeekDay>(existing?.holidays ?? []);
      const exceptionDays: ScheduleExceptionEntity["days"] = {
        ...(existing?.days ?? {}),
      };

      for (const day of days) {
        if (day.closed) {
          holidays.add(day.weekDay);
          delete exceptionDays[day.weekDay];
        } else {
          holidays.delete(day.weekDay);
          exceptionDays[day.weekDay] = day.shifts;
        }
      }

      await collection.updateOne(
        filter,
        {
          $set: {
            organizationId: this.props.organizationId,
            appId: weekly.appData._id,
            scope: "company",
            startDate,
            endDate,
            days: exceptionDays,
            holidays: [...holidays].sort((a, b) => a - b),
          },
          $setOnInsert: { _id: new ObjectId().toString() },
        },
        { upsert: true },
      );
    }

    await this.props.services.eventService.emit(
      SCHEDULE_CHANGED_EVENT_TYPE,
      {},
      systemEventSource,
    );

    logger.info(
      { days: imported.length, weeks: byWeek.size },
      "Imported Google special hours into weekly schedule",
    );
  }

  private async getWeeklyScheduleApp() {
    const logger = this.loggerFactory("getWeeklyScheduleApp");
    const apps = await this.props.services.connectedAppsService.getAppsByApp(
      WEEKLY_SCHEDULE_APP_NAME,
    );

    const connected = apps.find((app) => app.status === "connected") ?? apps[0];
    if (!connected) {
      logger.debug("Weekly schedule app is not installed");
      return undefined;
    }

    const [appData] =
      await this.props.services.connectedAppsService.getAppsData([
        connected._id,
      ]);

    if (!appData) {
      logger.debug(
        { appId: connected._id },
        "Weekly schedule app data was not found",
      );

      return undefined;
    }

    const { service } =
      await this.props.services.connectedAppsService.getAppService<{
        getSchedule: (
          appData: ConnectedAppData,
          start: Date,
          end: Date,
          memberId?: string,
        ) => Promise<Record<string, { start: string; end: string }[]>>;
      }>(connected._id);

    if (!service.getSchedule) {
      logger.debug(
        { appId: connected._id },
        "Weekly schedule app does not expose getSchedule",
      );

      return undefined;
    }

    logger.debug(
      { appId: connected._id, status: connected.status },
      "Resolved weekly schedule app for Google special hours",
    );

    return { appData, service };
  }

  public async listPerformance(
    appData: ConnectedAppData<GoogleBusinessProfileConfiguration>,
    query: { days?: 7 | 30; refresh?: boolean } = {},
  ): Promise<GbpPerformanceReport> {
    const logger = this.loggerFactory("listPerformance");
    const days = query.days === 7 ? 7 : 30;
    logger.debug(
      { appId: appData._id, days, refresh: query.refresh === true },
      "Listing Google Business Profile performance",
    );

    if (!appData.data?.locationName) {
      logger.debug(
        { appId: appData._id },
        "Skipping Google performance because no location is selected",
      );

      return emptyPerformanceReport(days, "no-location");
    }

    if (query.refresh) {
      await this.refreshPerformance(appData);
    } else {
      await this.refreshPerformanceIfStale(appData);
    }

    const latest = (await this.reloadAppData(appData._id)) ?? appData;
    const snapshot = latest.data?.performance;
    if (!snapshot) {
      logger.debug(
        {
          appId: appData._id,
          reason: latest.data?.performanceUnavailableReason ?? "unavailable",
        },
        "Google Business Profile performance snapshot is unavailable",
      );

      return emptyPerformanceReport(
        days,
        latest.data?.performanceUnavailableReason ?? "unavailable",
      );
    }

    return slicePerformanceReport(snapshot, days, {
      available: true,
      reason: latest.data?.performanceUnavailableReason,
      fetchedAt: latest.data?.performanceFetchedAt,
    });
  }

  private async refreshPerformanceIfStale(
    appData: ConnectedAppData<GoogleBusinessProfileConfiguration>,
  ) {
    const fetchedAt = appData.data?.performanceFetchedAt
      ? Date.parse(appData.data.performanceFetchedAt)
      : 0;

    const stale =
      !fetchedAt ||
      Date.now() - fetchedAt > GBP_PERFORMANCE_CACHE_TTL_SECONDS * 1000;

    const logger = this.loggerFactory("refreshPerformanceIfStale");
    if (stale) {
      logger.debug(
        { appId: appData._id, fetchedAt: appData.data?.performanceFetchedAt },
        "Google performance cache is stale; refreshing",
      );

      await this.refreshPerformance(appData);
      return;
    }

    logger.debug(
      { appId: appData._id, fetchedAt: appData.data?.performanceFetchedAt },
      "Google performance cache is still fresh",
    );
  }

  private async refreshPerformance(
    appData: ConnectedAppData<GoogleBusinessProfileConfiguration>,
  ) {
    const logger = this.loggerFactory("refreshPerformance");
    if (!appData.data?.locationName) {
      logger.debug(
        { appId: appData._id },
        "Skipping Google performance refresh because no location is selected",
      );

      return;
    }

    logger.debug(
      { appId: appData._id, locationName: appData.data.locationName },
      "Refreshing Google Business Profile performance",
    );

    try {
      const client = await this.getApiClient(appData);
      const range = performanceDateRange(GBP_PERFORMANCE_LOOKBACK_DAYS);
      const keywordRange = performanceKeywordRange();
      const series = await client.fetchDailyMetrics({
        locationName: appData.data.locationName,
        start: {
          year: range.start.year,
          month: range.start.month,
          day: range.start.day,
        },
        end: {
          year: range.end.year,
          month: range.end.month,
          day: range.end.day,
        },
      });

      const keywords = await client.listSearchKeywords({
        locationName: appData.data.locationName,
        start: {
          year: keywordRange.start.year,
          month: keywordRange.start.month,
        },
        end: { year: keywordRange.end.year, month: keywordRange.end.month },
        limit: GBP_PERFORMANCE_KEYWORD_LIMIT,
      });

      logger.debug(
        {
          appId: appData._id,
          metrics: series.length,
          keywords: keywords.length,
        },
        "Fetched Google Business Profile performance data",
      );

      const snapshot = buildPerformanceSnapshot({
        startDate: range.startDate,
        endDate: range.endDate,
        series,
        keywords,
        keywordsStart: keywordRange.startMonth,
        keywordsEnd: keywordRange.endMonth,
      });

      const fetchedAt = new Date().toISOString();

      const saved = await updateLocationData(this.props, appData, {
        performance: snapshot,
        performanceFetchedAt: fetchedAt,
        performanceUnavailableReason: undefined,
      });

      if (!saved) return;

      await this.emitAppEvent(GBP_PERFORMANCE_UPDATED_EVENT_TYPE, {
        appId: appData._id,
        performance: snapshot,
        fetchedAt,
      });

      logger.info(
        {
          appId: appData._id,
          impressions: snapshot.totals.impressions,
          keywords: snapshot.keywords.length,
        },
        "Google Business Profile performance refreshed",
      );
    } catch (error) {
      if (error instanceof GoogleAuthorizationExpiredError) {
        await this.markAuthorizationExpired(appData);
        return;
      }

      logger.error(
        { appId: appData._id, error },
        "Failed to refresh Google Business Profile performance",
      );

      await updateLocationData(this.props, appData, {
        performanceUnavailableReason: "unavailable",
      });
    }
  }

  private async refreshReviews(
    appData: ConnectedAppData<GoogleBusinessProfileConfiguration>,
    options?: { throwOnError?: boolean },
  ) {
    const logger = this.loggerFactory("refreshReviews");
    if (!appData.data?.locationName) {
      logger.debug(
        { appId: appData._id },
        "Skipping Google reviews refresh because no location is selected",
      );

      return;
    }

    logger.debug(
      { appId: appData._id, locationName: appData.data.locationName },
      "Refreshing Google reviews",
    );

    try {
      const client = await this.getApiClient(appData);
      const listed = await client.listReviews(appData.data.locationName, 50);
      logger.debug(
        { appId: appData._id, listed: listed.reviews.length },
        "Fetched Google Business Profile reviews",
      );

      let summary = listed.summary;
      try {
        summary = await client.getReviewSummary(
          appData.data.locationName,
          listed.summary,
        );
      } catch (error) {
        logger.debug(
          { appId: appData._id, error },
          "Google review summary request failed; using list totals",
        );
      }

      const mapsUri = appData.data.mapsUri;
      const reviews = listed.reviews.map((review) => ({
        ...review,
        permalink: mapsUri,
      }));

      const newReviews = newlyFetchedReviews(
        appData.data.reviewsFetchedAt,
        appData.data.reviews,
        reviews,
      );

      const fetchedAt = new Date().toISOString();

      const saved = await updateLocationData(this.props, appData, {
        reviews,
        reviewSummary: summary,
        reviewsFetchedAt: fetchedAt,
        reviewsUnavailableReason:
          summary.reviewCount === 0 && listed.reviews.length === 0
            ? "unverified-or-empty"
            : undefined,
      });

      if (!saved) return;

      await this.emitAppEvent(GBP_REVIEWS_UPDATED_EVENT_TYPE, {
        appId: appData._id,
        reviews,
        newReviews,
        reviewSummary: summary,
        fetchedAt,
      });

      logger.info(
        {
          appId: appData._id,
          reviewCount: summary.reviewCount,
          listed: listed.reviews.length,
        },
        "Google reviews refreshed",
      );
    } catch (error) {
      if (error instanceof GoogleAuthorizationExpiredError) {
        await this.markAuthorizationExpired(appData);
        if (options?.throwOnError) throw error;

        return;
      }

      logger.error(
        { appId: appData._id, error },
        "Failed to refresh Google reviews",
      );

      await updateLocationData(this.props, appData, {
        reviewsUnavailableReason: "unverified-or-empty",
      });

      if (options?.throwOnError) throw error;
    }
  }

  private async scheduleReviewsRefresh(appId: string) {
    const logger = this.loggerFactory("scheduleReviewsRefresh");
    logger.debug({ appId }, "Scheduling Google reviews refresh");

    try {
      await this.props.services.jobService.scheduleRepeatableJob(
        {
          type: "app",
          appId,
          payload: { type: GBP_REVIEWS_REFRESH_JOB_TYPE },
        },
        {
          id: `google-business-profile-reviews:${appId}`,
          every: GBP_REVIEWS_REFRESH_INTERVAL_SECONDS * 1000,
        },
      );

      logger.debug({ appId }, "Scheduled Google reviews refresh");
    } catch (error) {
      logger.error(
        { appId, error },
        "Failed to schedule Google reviews refresh",
      );
    }
  }

  private getRedirectUri() {
    return `${getAdminUrl()}/apps/oauth/${GOOGLE_BUSINESS_PROFILE_APP_NAME}/redirect`;
  }

  private requireLocation(
    appData: ConnectedAppData<GoogleBusinessProfileConfiguration>,
  ) {
    const logger = this.loggerFactory("requireLocation");
    if (!appData.data?.accountName || !appData.data.locationName) {
      logger.debug(
        { appId: appData._id },
        "Google Business Profile location is not selected",
      );

      throw new ConnectedAppRequestError(
        "invalid_google_business_profile_request",
        { request: "Select a Google location first" },
        400,
      );
    }

    return {
      accountName: appData.data.accountName,
      locationName: appData.data.locationName,
    };
  }

  private async listPhotos(
    appData: ConnectedAppData<GoogleBusinessProfileConfiguration>,
    options: { pageToken?: string; pageSize?: number } = {},
  ) {
    const logger = this.loggerFactory("listPhotos");
    if (!appData.data?.accountName || !appData.data.locationName) {
      logger.debug(
        { appId: appData._id },
        "Skipping Google photos because no location is selected",
      );

      return { items: [] };
    }

    const client = await this.getApiClient(appData);
    const page = await client.listMedia(
      appData.data.accountName,
      appData.data.locationName,
      options,
    );

    logger.debug(
      {
        appId: appData._id,
        count: page.items.length,
        hasNextPage: Boolean(page.nextPageToken),
      },
      "Listed Google Business Profile photos",
    );

    return page;
  }

  private async listPosts(
    appData: ConnectedAppData<GoogleBusinessProfileConfiguration>,
    options: { pageToken?: string; pageSize?: number } = {},
  ) {
    const logger = this.loggerFactory("listPosts");
    if (!appData.data?.accountName || !appData.data.locationName) {
      logger.debug(
        { appId: appData._id },
        "Skipping Google posts because no location is selected",
      );

      return { items: [] };
    }

    const client = await this.getApiClient(appData);
    const page = await client.listLocalPosts(
      appData.data.accountName,
      appData.data.locationName,
      options,
    );

    logger.debug(
      {
        appId: appData._id,
        count: page.items.length,
        hasNextPage: Boolean(page.nextPageToken),
      },
      "Listed Google Business Profile posts",
    );

    return page;
  }

  private async listPublicPhotos(query?: string, limit = 20) {
    const logger = this.loggerFactory("listPublicPhotos");
    logger.debug(
      { query, limit },
      "Listing public photos for Google Business Profile",
    );

    const organization =
      await this.props.services.organizationService.getOrganization();

    const websiteUrl = organization ? getWebsiteUrl(organization) : "";
    const result = await this.props.services.assetsService.getAssets({
      isPrivate: [false],
      accept: ["image/*"],
      search: query,
      limit,
      offset: 0,
    });

    const photos = result.items
      .filter((asset) => isLibraryPublicCandidate(asset))
      .filter((asset) => asset.filename.startsWith("public/"))
      .map((asset) => ({
        id: String(asset._id),
        filename: asset.filename,
        url: websiteUrl
          ? buildAssetUrl(websiteUrl, asset.filename)
          : `/assets/${asset.filename}`,
      }));

    logger.debug(
      { query, count: photos.length },
      "Listed public photos for Google Business Profile",
    );

    return photos;
  }

  private async resolvePublicPhotoUrl(input: {
    assetId?: string;
    filename?: string;
    assetPath?: string;
  }) {
    const logger = this.loggerFactory("resolvePublicPhotoUrl");
    const assets = this.props.services.assetsService;
    const asset = input.assetId
      ? await assets.getAsset(input.assetId)
      : await assets.findAssetByFilename(
          filenameFromAssetPath(input.filename || input.assetPath),
        );

    if (!asset) {
      logger.debug(
        { assetId: input.assetId, filename: input.filename },
        "Public photo was not found",
      );

      throw new ConnectedAppRequestError(
        "invalid_google_business_profile_request",
        { request: "Public photo not found" },
        400,
      );
    }

    if (
      !isLibraryPublicCandidate(asset) ||
      !asset.filename.startsWith("public/")
    ) {
      logger.debug(
        { filename: asset.filename },
        "Rejected Google photo because it is not a public library asset",
      );

      throw new ConnectedAppRequestError(
        "invalid_google_business_profile_request",
        { request: "Only public library photos can be sent to Google" },
        400,
      );
    }

    if (!asset.mimeType.startsWith("image/")) {
      logger.debug(
        { filename: asset.filename, mimeType: asset.mimeType },
        "Rejected Google photo because it is not an image",
      );

      throw new ConnectedAppRequestError(
        "invalid_google_business_profile_request",
        { request: "Google listing photos must be images" },
        400,
      );
    }

    const organization =
      await this.props.services.organizationService.getOrganization();

    if (!organization) {
      logger.debug("Website URL is required to share a public photo");
      throw new ConnectedAppRequestError(
        "invalid_google_business_profile_request",
        { request: "Website URL is required to share a public photo" },
        400,
      );
    }

    const sourceUrl = buildAssetUrl(
      getWebsiteUrl(organization),
      asset.filename,
    );

    logger.debug(
      { filename: asset.filename },
      "Resolved public photo URL for Google Business Profile",
    );

    return sourceUrl;
  }

  private async addPhoto(
    appData: ConnectedAppData<GoogleBusinessProfileConfiguration>,
    input: {
      assetId?: string;
      filename?: string;
      assetPath?: string;
      category: string;
      description?: string;
    },
  ) {
    const logger = this.loggerFactory("addPhoto");
    const location = this.requireLocation(appData);
    const sourceUrl = await this.resolvePublicPhotoUrl(input);
    logger.info(
      {
        appId: appData._id,
        category: input.category,
        sourceUrl,
      },
      "Uploading a public photo to Google Business Profile",
    );

    const client = await this.getApiClient(appData);
    const photo = await client.createMedia(
      location.accountName,
      location.locationName,
      {
        sourceUrl,
        category: input.category,
        description: input.description,
      },
    );

    logger.debug(
      { appId: appData._id, name: photo.name },
      "Uploaded a public photo to Google Business Profile",
    );

    return photo;
  }

  private async deletePhoto(
    appData: ConnectedAppData<GoogleBusinessProfileConfiguration>,
    name: string,
  ) {
    const logger = this.loggerFactory("deletePhoto");
    this.requireLocation(appData);
    logger.info(
      { appId: appData._id, name },
      "Deleting a Google Business Profile photo",
    );

    const client = await this.getApiClient(appData);
    await client.deleteMedia(name);
    logger.debug(
      { appId: appData._id, name },
      "Deleted a Google Business Profile photo",
    );
  }

  private async createPost(
    appData: ConnectedAppData<GoogleBusinessProfileConfiguration>,
    input: {
      summary: string;
      topicType: string;
      languageCode?: string;
      callToAction?: { actionType: string; url?: string };
      assetId?: string;
      filename?: string;
      assetPath?: string;
      eventTitle?: string;
      eventStartDate?: string;
      eventEndDate?: string;
    },
  ) {
    const logger = this.loggerFactory("createPost");
    const location = this.requireLocation(appData);
    logger.debug(
      { appId: appData._id, topicType: input.topicType },
      "Preparing a Google Business Profile post",
    );

    const { brand } =
      await this.props.services.configurationService.getConfigurations("brand");

    const language = input.languageCode || brand.language || "en";
    const body: Record<string, unknown> = {
      languageCode: language,
      summary: input.summary,
      topicType: input.topicType,
    };

    const callToAction = googleCallToAction(input.callToAction);
    if (callToAction) {
      body.callToAction = callToAction;
    }

    if (input.assetId || input.filename || input.assetPath) {
      body.media = [
        {
          mediaFormat: "PHOTO",
          sourceUrl: await this.resolvePublicPhotoUrl(input),
        },
      ];
    }

    if (input.topicType === "EVENT") {
      const startDate = dateParts(input.eventStartDate);
      const endDate = dateParts(input.eventEndDate) ?? startDate;
      if (!input.eventTitle || !startDate) {
        logger.debug(
          { appId: appData._id },
          "Rejected Google event post because title or start date is missing",
        );

        throw new ConnectedAppRequestError(
          "invalid_google_business_profile_request",
          { request: "Event posts need a title and start date" },
          400,
        );
      }

      body.event = {
        title: input.eventTitle,
        schedule: { startDate, endDate },
      };
    }

    logger.info(
      { appId: appData._id, topicType: input.topicType },
      "Creating a Google Business Profile post",
    );

    const client = await this.getApiClient(appData);
    const post = await client.createLocalPost(
      location.accountName,
      location.locationName,
      body,
    );

    logger.debug(
      { appId: appData._id, name: post.name },
      "Created a Google Business Profile post",
    );

    return post;
  }

  private async updatePost(
    appData: ConnectedAppData<GoogleBusinessProfileConfiguration>,
    input: {
      name: string;
      summary: string;
      callToAction?: { actionType: string; url?: string };
      assetId?: string;
      filename?: string;
      assetPath?: string;
      clearMedia?: boolean;
    },
  ) {
    const logger = this.loggerFactory("updatePost");
    this.requireLocation(appData);
    logger.info(
      { appId: appData._id, name: input.name },
      "Updating a Google Business Profile post",
    );

    const hasPhoto = Boolean(
      input.assetId || input.filename || input.assetPath,
    );

    let media: Array<{ mediaFormat: "PHOTO"; sourceUrl: string }> | undefined;

    if (hasPhoto) {
      media = [
        {
          mediaFormat: "PHOTO",
          sourceUrl: await this.resolvePublicPhotoUrl(input),
        },
      ];
    } else if (input.clearMedia) {
      media = [];
    }

    const client = await this.getApiClient(appData);
    const post = await client.patchLocalPost(input.name, {
      summary: input.summary,
      callToAction: googleCallToAction(input.callToAction),
      media,
    });

    logger.debug(
      { appId: appData._id, name: input.name },
      "Updated a Google Business Profile post",
    );

    return post;
  }

  private async deletePost(
    appData: ConnectedAppData<GoogleBusinessProfileConfiguration>,
    name: string,
  ) {
    const logger = this.loggerFactory("deletePost");
    this.requireLocation(appData);
    logger.info(
      { appId: appData._id, name },
      "Deleting a Google Business Profile post",
    );

    const client = await this.getApiClient(appData);
    await client.deleteLocalPost(name);
    logger.debug(
      { appId: appData._id, name },
      "Deleted a Google Business Profile post",
    );
  }

  private getOAuthClient() {
    const logger = this.loggerFactory("getOAuthClient");
    const clientId = process.env.GOOGLE_BUSINESS_PROFILE_APP_CLIENT_ID;
    const clientSecret = process.env.GOOGLE_BUSINESS_PROFILE_APP_CLIENT_SECRET;
    const redirectUri = this.getRedirectUri();

    if (!clientId || !clientSecret || !process.env.ADMIN_DOMAIN) {
      logger.error(
        {
          hasClientId: !!clientId,
          hasClientSecret: !!clientSecret,
          hasAdminDomain: !!process.env.ADMIN_DOMAIN,
          redirectUri,
        },
        "Google Business Profile OAuth env vars are not configured",
      );

      throw new ConnectedAppError(
        "app_google-business-profile_admin.statusText.missing_oauth_config" satisfies GoogleBusinessProfileAdminAllKeys,
      );
    }

    logger.debug(
      { redirectUri },
      "Creating Google Business Profile OAuth client",
    );

    return new OAuth2Client({ clientId, clientSecret, redirectUri });
  }

  private async markAuthorizationExpired(
    appData: ConnectedAppData<GoogleBusinessProfileConfiguration>,
  ) {
    if (
      appData.status === "failed" &&
      statusTextKey(appData.statusText) === AUTHORIZATION_EXPIRED
    ) {
      return;
    }

    await this.props.update({
      status: "failed",
      statusText: AUTHORIZATION_EXPIRED,
    });
  }

  private async getApiClient(
    appData: ConnectedAppData<GoogleBusinessProfileConfiguration>,
  ) {
    const logger = this.loggerFactory("getApiClient");
    logger.debug(
      { appId: appData._id },
      "Creating Google Business Profile API client",
    );

    const client = this.getOAuthClient();
    const token = appData.token as GoogleOAuthTokens | undefined;
    if (!token?.access_token || !token.refresh_token) {
      logger.error({ appId: appData._id }, "App is not authorized");

      throw new GoogleAuthorizationExpiredError();
    }

    client.setCredentials({
      access_token: decrypt(token.access_token),
      refresh_token: decrypt(token.refresh_token),
      scope: token.scope ?? undefined,
      id_token: token.id_token ?? undefined,
      expiry_date: token.expiry_date ?? undefined,
      token_type: token.token_type ?? undefined,
    });

    client.on("tokens", async (tokens) => {
      logger.debug(
        {
          appId: appData._id,
          hasNewRefreshToken: !!tokens.refresh_token,
        },
        "Received new tokens from Google OAuth",
      );

      await this.props.update({
        token: mergeRefreshedGoogleOAuthTokens(token, tokens),
      });
    });

    return new GoogleBusinessProfileClient(client);
  }

  public async unInstall(
    appData: ConnectedAppData<GoogleBusinessProfileConfiguration>,
  ): Promise<ConnectedAppUninstallResult> {
    const logger = this.loggerFactory("unInstall");
    logger.debug(
      { appId: appData._id },
      "Uninstalling Google Business Profile app",
    );

    try {
      await this.props.services.jobService.removeRepeatableJob(
        `google-business-profile-reviews:${appData._id}`,
      );

      logger.debug(
        { appId: appData._id },
        "Removed Google reviews refresh job",
      );
    } catch (error) {
      logger.error(
        { appId: appData._id, error },
        "Failed to remove Google reviews refresh job",
      );
    }

    logger.info(
      { appId: appData._id },
      "Google Business Profile app uninstalled",
    );

    return { success: true, code: "ok" };
  }
}

export default GoogleBusinessProfileConnectedApp;
