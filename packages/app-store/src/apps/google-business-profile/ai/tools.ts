import type { AppAIToolDefinition, ConnectedAppData } from "@hacado/types/apps";
import { randomUUID } from "node:crypto";
import { withAppAiToolsAuth } from "../../../lib/app-ai-tool-auth";
import { GOOGLE_BUSINESS_PROFILE_APP_NAME } from "../const";
import type {
  GbpMediaItem,
  GbpPerformanceReport,
  GbpPost,
  GbpReviewItem,
  ListingDiffRow,
} from "../models";

function genericProposal(
  action: string,
  title: string,
  summary: string | undefined,
  data: Record<string, unknown>,
) {
  return {
    proposal: {
      id: randomUUID(),
      kind: "generic" as const,
      title,
      summary,
      payload: {
        app: GOOGLE_BUSINESS_PROFILE_APP_NAME,
        action,
        ...data,
      },
    },
  };
}

const listingFieldHint =
  "Fields: name, phone, address, description, website, appointmentUrl, categories, regularHours, specialHours. Name, address, and categories are primary Google fields and need confirmPrimary true after the user confirms.";

const googleBusinessProfileAiToolDefinitions: AppAIToolDefinition[] = [
  {
    name: "get_google_business_listing",
    description:
      "Read the connected Google Business Profile listing: selected location, Hacado vs Google field diff, and whether hours, links, or the description auto-update. Read-only.",
    priority: 7,
    routingHint:
      "Use when the user asks about Google Business Profile, Google listing, Google hours, or Google reviews listing status.",
    ui: {
      label: "Loading Google listing…",
      labelKey: "app_google-business-profile_admin.ai.tools.loadingListing",
    },
    inputSchema: {
      type: "object",
      properties: {},
      additionalProperties: false,
    },
  },
  {
    name: "get_google_business_performance",
    description:
      "Read Google Business Profile performance for the connected listing: Search and Maps impressions, website clicks, call clicks, direction requests, messaging clicks, Reserve with Google bookings, food menu clicks, and monthly search keywords. Optional days is 7 or 30 and defaults to 30. Daily data only. Keyword counts may be a privacy threshold instead of an exact number. Read-only.",
    priority: 7,
    routingHint:
      "Use when the user asks how the Google listing performed, Google views, Google calls, website clicks from Google, directions, or which searches found the business.",
    ui: {
      label: "Loading Google performance…",
      labelKey: "app_google-business-profile_admin.ai.tools.loadingPerformance",
    },
    inputSchema: {
      type: "object",
      properties: {
        days: { type: "number" },
      },
      additionalProperties: false,
    },
  },
  {
    name: "list_google_business_photos",
    description:
      "List photos currently on the connected Google Business Profile listing. Read-only.",
    ui: {
      label: "Loading Google photos…",
      labelKey: "app_google-business-profile_admin.ai.tools.loadingPhotos",
    },
    inputSchema: {
      type: "object",
      properties: {},
      additionalProperties: false,
    },
  },
  {
    name: "list_google_business_reviews",
    description:
      "List Google reviews for the connected listing, including the owner reply when present. Always reads the latest reviews from Google. Read-only.",
    ui: {
      label: "Loading Google reviews…",
      labelKey: "app_google-business-profile_admin.ai.tools.loadingReviews",
    },
    inputSchema: {
      type: "object",
      properties: {},
      additionalProperties: false,
    },
  },
  {
    name: "list_google_business_posts",
    description:
      "List posts on the connected Google Business Profile listing. Always reads the latest posts from Google. Call this before writing a new post so you do not repeat an existing one. Read-only.",
    ui: {
      label: "Loading Google posts…",
      labelKey: "app_google-business-profile_admin.ai.tools.loadingPosts",
    },
    inputSchema: {
      type: "object",
      properties: {},
      additionalProperties: false,
    },
  },
  {
    name: "list_public_photos",
    description:
      "List public Hacado library photos that can be uploaded to Google Business Profile. Google can fetch only public assets. Optional query. Read-only.",
    ui: {
      label: "Loading public photos…",
      labelKey:
        "app_google-business-profile_admin.ai.tools.loadingPublicPhotos",
    },
    inputSchema: {
      type: "object",
      properties: {
        query: { type: "string" },
        limit: { type: "number" },
      },
      additionalProperties: false,
    },
  },
  {
    name: "propose_update_google_listing",
    description: [
      "Propose pushing selected Hacado listing fields to Google (does not save).",
      listingFieldHint,
      "To change the Google name, include name and confirmPrimary true after the user agrees.",
    ].join(" "),
    priority: 8,
    routingHint:
      "Use when the user wants to update the Google Business Profile name, address, hours, phone, website, categories, or description.",
    ui: {
      label: "Preparing Google listing update…",
      labelKey:
        "app_google-business-profile_admin.ai.tools.proposingListingUpdate",
    },
    inputSchema: {
      type: "object",
      properties: {
        fields: { type: "array", items: { type: "string" } },
        confirmPrimary: { type: "boolean" },
        title: { type: "string" },
        summary: { type: "string" },
      },
      required: ["fields"],
      additionalProperties: false,
    },
  },
  {
    name: "propose_push_google_hours",
    description:
      "Propose sending Hacado company hours, Weekly schedule exceptions, and phone to Google now (does not save).",
    ui: {
      label: "Preparing Google hours update…",
      labelKey: "app_google-business-profile_admin.ai.tools.proposingHoursPush",
    },
    inputSchema: {
      type: "object",
      properties: {
        title: { type: "string" },
        summary: { type: "string" },
      },
      additionalProperties: false,
    },
  },
  {
    name: "propose_set_google_hours_auto_update",
    description:
      "Propose turning automatic Google hours updates on or off (does not save). When off, Hacado stops pushing hours after schedule edits. Manual push still works.",
    ui: {
      label: "Preparing hours auto-update setting…",
      labelKey:
        "app_google-business-profile_admin.ai.tools.proposingHoursAutoUpdate",
    },
    inputSchema: {
      type: "object",
      properties: {
        enabled: { type: "boolean" },
        title: { type: "string" },
        summary: { type: "string" },
      },
      required: ["enabled"],
      additionalProperties: false,
    },
  },
  {
    name: "propose_add_google_photo",
    description:
      "Propose uploading a public Hacado photo to Google Business Profile (does not save). Provide assetId, filename, or assetPath from list_public_photos. Category defaults to ADDITIONAL. COVER and PROFILE replace the current cover or profile photo.",
    ui: {
      label: "Preparing Google photo upload…",
      labelKey: "app_google-business-profile_admin.ai.tools.proposingAddPhoto",
    },
    inputSchema: {
      type: "object",
      properties: {
        assetId: { type: "string" },
        filename: { type: "string" },
        assetPath: { type: "string" },
        category: { type: "string" },
        description: { type: "string" },
        title: { type: "string" },
        summary: { type: "string" },
      },
      additionalProperties: false,
    },
  },
  {
    name: "propose_delete_google_photo",
    description:
      "Propose deleting a Google Business Profile photo by name from list_google_business_photos (does not save).",
    ui: {
      label: "Preparing Google photo deletion…",
      labelKey:
        "app_google-business-profile_admin.ai.tools.proposingDeletePhoto",
    },
    inputSchema: {
      type: "object",
      properties: {
        name: { type: "string" },
        title: { type: "string" },
        summary: { type: "string" },
      },
      required: ["name"],
      additionalProperties: false,
    },
  },
  {
    name: "propose_create_google_post",
    description:
      "Propose creating a Google Business Profile post (does not save). summary is required. topicType is STANDARD, EVENT, or OFFER. Optional callToAction { actionType, url }, optional public photo assetId/filename/assetPath, and EVENT fields eventTitle, eventStartDate, eventEndDate as YYYY-MM-DD.",
    ui: {
      label: "Preparing Google post…",
      labelKey:
        "app_google-business-profile_admin.ai.tools.proposingCreatePost",
    },
    inputSchema: {
      type: "object",
      properties: {
        summary: { type: "string" },
        topicType: { type: "string" },
        callToAction: { type: "object" },
        assetId: { type: "string" },
        filename: { type: "string" },
        assetPath: { type: "string" },
        eventTitle: { type: "string" },
        eventStartDate: { type: "string" },
        eventEndDate: { type: "string" },
        title: { type: "string" },
        summaryText: { type: "string" },
      },
      required: ["summary"],
      additionalProperties: false,
    },
  },
  {
    name: "propose_update_google_post",
    description:
      "Propose updating a Google Business Profile post summary (does not save). Requires name from list_google_business_posts and the new summary.",
    ui: {
      label: "Preparing Google post update…",
      labelKey:
        "app_google-business-profile_admin.ai.tools.proposingUpdatePost",
    },
    inputSchema: {
      type: "object",
      properties: {
        name: { type: "string" },
        postSummary: { type: "string" },
        title: { type: "string" },
        summary: { type: "string" },
      },
      required: ["name", "postSummary"],
      additionalProperties: false,
    },
  },
  {
    name: "propose_reply_google_review",
    description:
      "Propose posting or updating the owner reply on a Google review (does not save). Requires reviewId from list_google_business_reviews and comment.",
    ui: {
      label: "Preparing Google review reply…",
      labelKey:
        "app_google-business-profile_admin.ai.tools.proposingReviewReply",
    },
    inputSchema: {
      type: "object",
      properties: {
        reviewId: { type: "string" },
        comment: { type: "string" },
        title: { type: "string" },
        summary: { type: "string" },
      },
      required: ["reviewId", "comment"],
      additionalProperties: false,
    },
  },
  {
    name: "propose_delete_google_review_reply",
    description:
      "Propose deleting the owner reply on a Google review (does not save). Requires reviewId from list_google_business_reviews.",
    ui: {
      label: "Preparing Google review reply deletion…",
      labelKey:
        "app_google-business-profile_admin.ai.tools.proposingDeleteReviewReply",
    },
    inputSchema: {
      type: "object",
      properties: {
        reviewId: { type: "string" },
        title: { type: "string" },
        summary: { type: "string" },
      },
      required: ["reviewId"],
      additionalProperties: false,
    },
  },
  {
    name: "propose_delete_google_post",
    description:
      "Propose deleting a Google Business Profile post by name (does not save).",
    ui: {
      label: "Preparing Google post deletion…",
      labelKey:
        "app_google-business-profile_admin.ai.tools.proposingDeletePost",
    },
    inputSchema: {
      type: "object",
      properties: {
        name: { type: "string" },
        title: { type: "string" },
        summary: { type: "string" },
      },
      required: ["name"],
      additionalProperties: false,
    },
  },
];

export const GOOGLE_BUSINESS_PROFILE_AI_TOOL_DEFINITIONS = withAppAiToolsAuth(
  googleBusinessProfileAiToolDefinitions,
  { resource: "app", action: "useCompany" },
);

export async function executeGoogleBusinessProfileAiTool(
  name: string,
  args: Record<string, unknown>,
  input: {
    appData: ConnectedAppData;
    getListing: () => Promise<{
      locationName?: string;
      title?: string;
      autoPushHours: boolean;
      autoPushUrls: boolean;
      autoPushDescription: boolean;
      diff: ListingDiffRow[];
    }>;
    listPhotos: () => Promise<GbpMediaItem[]>;
    listPosts: () => Promise<GbpPost[]>;
    listReviews: () => Promise<GbpReviewItem[]>;
    listPublicPhotos: (
      query?: string,
      limit?: number,
    ) => Promise<Array<{ id: string; filename: string; url: string }>>;
    getPerformance: (days: 7 | 30) => Promise<GbpPerformanceReport>;
  },
): Promise<unknown> {
  if (name === "get_google_business_listing") {
    return { available: true, ...(await input.getListing()) };
  }

  if (name === "get_google_business_performance") {
    const days = args.days === 7 ? 7 : 30;
    return input.getPerformance(days);
  }

  if (name === "list_google_business_photos") {
    return { available: true, photos: await input.listPhotos() };
  }

  if (name === "list_google_business_posts") {
    return { available: true, posts: await input.listPosts() };
  }

  if (name === "list_google_business_reviews") {
    return { available: true, reviews: await input.listReviews() };
  }

  if (name === "list_public_photos") {
    const query = typeof args.query === "string" ? args.query.trim() : "";
    const limit =
      typeof args.limit === "number" && Number.isFinite(args.limit)
        ? Math.min(Math.max(Math.trunc(args.limit), 1), 40)
        : 20;

    return {
      available: true,
      photos: await input.listPublicPhotos(query || undefined, limit),
    };
  }

  if (name === "propose_update_google_listing") {
    const fields = Array.isArray(args.fields)
      ? args.fields.filter(
          (field): field is string => typeof field === "string",
        )
      : [];

    if (!fields.length) return { error: "fields is required" };

    const primary = fields.some((field) =>
      ["name", "address", "categories"].includes(field),
    );

    if (primary && args.confirmPrimary !== true) {
      return {
        error:
          "name, address, and categories need confirmPrimary true after the user confirms",
      };
    }

    return genericProposal(
      "push",
      typeof args.title === "string" ? args.title : "Update Google listing",
      typeof args.summary === "string" ? args.summary : undefined,
      { fields, confirmPrimary: args.confirmPrimary === true },
    );
  }

  if (name === "propose_push_google_hours") {
    return genericProposal(
      "push",
      typeof args.title === "string" ? args.title : "Update Google hours",
      typeof args.summary === "string" ? args.summary : undefined,
      { fields: ["regularHours", "specialHours", "phone"] },
    );
  }

  if (name === "propose_set_google_hours_auto_update") {
    if (typeof args.enabled !== "boolean") {
      return { error: "enabled is required" };
    }

    return genericProposal(
      "set-settings",
      typeof args.title === "string"
        ? args.title
        : args.enabled
          ? "Turn on automatic Google hours updates"
          : "Turn off automatic Google hours updates",
      typeof args.summary === "string" ? args.summary : undefined,
      { autoPushHours: args.enabled },
    );
  }

  if (name === "propose_add_google_photo") {
    if (!args.assetId && !args.filename && !args.assetPath) {
      return { error: "assetId, filename, or assetPath is required" };
    }

    return genericProposal(
      "add-photo",
      typeof args.title === "string" ? args.title : "Add Google photo",
      typeof args.summary === "string" ? args.summary : undefined,
      {
        assetId: args.assetId,
        filename: args.filename,
        assetPath: args.assetPath,
        category:
          typeof args.category === "string" ? args.category : "ADDITIONAL",
        description: args.description,
      },
    );
  }

  if (name === "propose_delete_google_photo") {
    const mediaName = typeof args.name === "string" ? args.name.trim() : "";
    if (!mediaName) return { error: "name is required" };

    return genericProposal(
      "delete-photo",
      typeof args.title === "string" ? args.title : "Delete Google photo",
      typeof args.summary === "string" ? args.summary : undefined,
      { name: mediaName },
    );
  }

  if (name === "propose_create_google_post") {
    const summary = typeof args.summary === "string" ? args.summary.trim() : "";
    if (!summary) return { error: "summary is required" };

    return genericProposal(
      "create-post",
      typeof args.title === "string" ? args.title : "Create Google post",
      typeof args.summaryText === "string" ? args.summaryText : undefined,
      {
        summary,
        topicType:
          typeof args.topicType === "string" ? args.topicType : "STANDARD",
        callToAction: args.callToAction,
        assetId: args.assetId,
        filename: args.filename,
        assetPath: args.assetPath,
        eventTitle: args.eventTitle,
        eventStartDate: args.eventStartDate,
        eventEndDate: args.eventEndDate,
      },
    );
  }

  if (name === "propose_update_google_post") {
    const postName = typeof args.name === "string" ? args.name.trim() : "";
    const postSummary =
      typeof args.postSummary === "string" ? args.postSummary.trim() : "";

    if (!postName || !postSummary) {
      return { error: "name and postSummary are required" };
    }

    return genericProposal(
      "update-post",
      typeof args.title === "string" ? args.title : "Update Google post",
      typeof args.summary === "string" ? args.summary : undefined,
      { name: postName, summary: postSummary },
    );
  }

  if (name === "propose_reply_google_review") {
    const reviewId =
      typeof args.reviewId === "string" ? args.reviewId.trim() : "";

    const comment = typeof args.comment === "string" ? args.comment.trim() : "";
    if (!reviewId || !comment) {
      return { error: "reviewId and comment are required" };
    }

    return genericProposal(
      "reply-review",
      typeof args.title === "string" ? args.title : "Reply to Google review",
      typeof args.summary === "string" ? args.summary : undefined,
      { reviewId, comment },
    );
  }

  if (name === "propose_delete_google_review_reply") {
    const reviewId =
      typeof args.reviewId === "string" ? args.reviewId.trim() : "";

    if (!reviewId) return { error: "reviewId is required" };

    return genericProposal(
      "delete-review-reply",
      typeof args.title === "string"
        ? args.title
        : "Delete Google review reply",
      typeof args.summary === "string" ? args.summary : undefined,
      { reviewId },
    );
  }

  if (name === "propose_delete_google_post") {
    const postName = typeof args.name === "string" ? args.name.trim() : "";
    if (!postName) return { error: "name is required" };

    return genericProposal(
      "delete-post",
      typeof args.title === "string" ? args.title : "Delete Google post",
      typeof args.summary === "string" ? args.summary : undefined,
      { name: postName },
    );
  }

  return { error: `Unknown tool: ${name}` };
}
