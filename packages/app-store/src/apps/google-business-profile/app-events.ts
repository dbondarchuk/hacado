import type { AppEventConfig, EventDefinition } from "@hacado/types/events";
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
  type GbpListingUpdatedPayload,
  type GbpPhotoCreatedPayload,
  type GbpPhotoDeletedPayload,
  type GbpPostCreatedPayload,
  type GbpPostUpdatedPayload,
  type GbpReviewRepliedPayload,
  type GbpReviewsUpdatedPayload,
} from "./models/events";
import { unansweredReviewsAmong } from "./service/reviews-diff";
import { GoogleBusinessProfileAdminAllKeys } from "./translations/types";

const GBP_ADMIN_AUDIENCE = {
  requiredPermissions: [
    { resource: "app" as const, action: "useCompany" as const },
  ],
};

function syncEvent(type: string): EventDefinition {
  return {
    type,
    recordActivity: false,
    dashboardNotification: false,
    emailNotifications: false,
    smsNotifications: false,
  };
}

function activityEvent(
  type: string,
  recordActivity: NonNullable<EventDefinition["recordActivity"]>,
): EventDefinition {
  return {
    type,
    recordActivity,
    dashboardNotification: false,
    emailNotifications: false,
    smsNotifications: false,
  };
}

function reviewsHref(reviews: GbpReviewsUpdatedPayload["newReviews"]) {
  if (reviews.length === 1) {
    return `/dashboard/google-business-profile/reviews?review=${encodeURIComponent(reviews[0]!.id)}`;
  }

  return "/dashboard/google-business-profile/reviews";
}

function unansweredReviewNotification(payload: GbpReviewsUpdatedPayload) {
  const unanswered = unansweredReviewsAmong(payload.newReviews);
  if (unanswered.length === 0) {
    return null;
  }

  if (unanswered.length === 1) {
    const review = unanswered[0]!;
    const title = {
      key: "app_google-business-profile_admin.notifications.newReview.title" satisfies GoogleBusinessProfileAdminAllKeys,
      args: { author: review.author },
    };

    const message = {
      key: "app_google-business-profile_admin.notifications.newReview.message" satisfies GoogleBusinessProfileAdminAllKeys,
      args: { rating: review.rating },
    };

    return {
      title,
      message,
      href: reviewsHref(unanswered),
      viewKey:
        "app_google-business-profile_admin.notifications.newReview.view" satisfies GoogleBusinessProfileAdminAllKeys,
    };
  }

  const title = {
    key: "app_google-business-profile_admin.notifications.newReviews.title" satisfies GoogleBusinessProfileAdminAllKeys,
    args: { count: unanswered.length },
  };

  const message = {
    key: "app_google-business-profile_admin.notifications.newReviews.message" satisfies GoogleBusinessProfileAdminAllKeys,
  };

  return {
    title,
    message,
    href: reviewsHref(unanswered),
    viewKey:
      "app_google-business-profile_admin.notifications.newReviews.view" satisfies GoogleBusinessProfileAdminAllKeys,
  };
}

export const GOOGLE_BUSINESS_PROFILE_APP_EVENTS: AppEventConfig = {
  events: [
    {
      type: GBP_REVIEWS_UPDATED_EVENT_TYPE,
      recordActivity: false,
      dashboardNotification: (envelope) => {
        const payload = envelope.payload as GbpReviewsUpdatedPayload;
        const copy = unansweredReviewNotification(payload);
        if (!copy) {
          return null;
        }

        return {
          type: GBP_REVIEWS_UPDATED_EVENT_TYPE,
          toast: {
            type: "info",
            title: copy.title,
            message: copy.message,
            action: {
              label: { key: copy.viewKey },
              href: copy.href,
            },
          },
          audience: GBP_ADMIN_AUDIENCE,
        };
      },
      pushNotification: (envelope) => {
        const payload = envelope.payload as GbpReviewsUpdatedPayload;
        const copy = unansweredReviewNotification(payload);
        if (!copy) {
          return null;
        }

        return {
          title: copy.title,
          body: copy.message,
          url: copy.href,
          tag: GBP_REVIEWS_UPDATED_EVENT_TYPE,
          audience: GBP_ADMIN_AUDIENCE,
        };
      },
      emailNotifications: false,
      smsNotifications: false,
    } as EventDefinition<GbpReviewsUpdatedPayload>,
    {
      type: GBP_LISTING_UPDATED_EVENT_TYPE,
      recordActivity: (envelope) => {
        const payload = envelope.payload as GbpListingUpdatedPayload;
        if (payload.action !== "import" && payload.action !== "push") {
          return false;
        }

        return {
          eventId: envelope.id,
          eventType: envelope.type,
          title: {
            key: "app_google-business-profile_admin.events.listingUpdated.title" satisfies GoogleBusinessProfileAdminAllKeys,
          },
          description: {
            key: "app_google-business-profile_admin.events.listingUpdated.description" satisfies GoogleBusinessProfileAdminAllKeys,
            args: { fields: (payload.fields ?? []).join(", ") },
          },
          link: "/dashboard/google-business-profile/listing",
          source: envelope.source,
        };
      },
      dashboardNotification: false,
      emailNotifications: false,
      smsNotifications: false,
    } as EventDefinition<GbpListingUpdatedPayload>,
    activityEvent(GBP_POST_CREATED_EVENT_TYPE, (envelope) => {
      const { post } = envelope.payload as GbpPostCreatedPayload;
      return {
        eventId: envelope.id,
        eventType: envelope.type,
        title: {
          key: "app_google-business-profile_admin.events.postCreated.title" satisfies GoogleBusinessProfileAdminAllKeys,
        },
        description: {
          key: "app_google-business-profile_admin.events.postCreated.description" satisfies GoogleBusinessProfileAdminAllKeys,
          args: { summary: post.summary ?? "" },
        },
        link: "/dashboard/google-business-profile/posts",
        source: envelope.source,
      };
    }),
    activityEvent(GBP_POST_UPDATED_EVENT_TYPE, (envelope) => {
      const { post } = envelope.payload as GbpPostUpdatedPayload;
      return {
        eventId: envelope.id,
        eventType: envelope.type,
        title: {
          key: "app_google-business-profile_admin.events.postUpdated.title" satisfies GoogleBusinessProfileAdminAllKeys,
        },
        description: {
          key: "app_google-business-profile_admin.events.postUpdated.description" satisfies GoogleBusinessProfileAdminAllKeys,
          args: { summary: post.summary ?? "" },
        },
        link: "/dashboard/google-business-profile/posts",
        source: envelope.source,
      };
    }),
    activityEvent(GBP_SETTINGS_UPDATED_EVENT_TYPE, (envelope) => ({
      eventId: envelope.id,
      eventType: envelope.type,
      title: {
        key: "app_google-business-profile_admin.events.settingsUpdated.title" satisfies GoogleBusinessProfileAdminAllKeys,
      },
      description: {
        key: "app_google-business-profile_admin.events.settingsUpdated.description" satisfies GoogleBusinessProfileAdminAllKeys,
      },
      link: "/dashboard/google-business-profile/settings",
      source: envelope.source,
    })),
    activityEvent(GBP_PHOTO_CREATED_EVENT_TYPE, (envelope) => {
      const { photo } = envelope.payload as GbpPhotoCreatedPayload;
      return {
        eventId: envelope.id,
        eventType: envelope.type,
        title: {
          key: "app_google-business-profile_admin.events.photoAdded.title" satisfies GoogleBusinessProfileAdminAllKeys,
        },
        description: {
          key: "app_google-business-profile_admin.events.photoAdded.description" satisfies GoogleBusinessProfileAdminAllKeys,
          args: { category: photo.category ?? "" },
        },
        link: "/dashboard/google-business-profile/photos",
        source: envelope.source,
      };
    }),
    activityEvent(GBP_PHOTO_DELETED_EVENT_TYPE, (envelope) => {
      const payload = envelope.payload as GbpPhotoDeletedPayload;
      return {
        eventId: envelope.id,
        eventType: envelope.type,
        title: {
          key: "app_google-business-profile_admin.events.photoDeleted.title" satisfies GoogleBusinessProfileAdminAllKeys,
        },
        description: {
          key: "app_google-business-profile_admin.events.photoDeleted.description" satisfies GoogleBusinessProfileAdminAllKeys,
          args: { name: payload.name },
        },
        link: "/dashboard/google-business-profile/photos",
        source: envelope.source,
      };
    }),
    activityEvent(GBP_REVIEW_REPLIED_EVENT_TYPE, (envelope) => {
      const payload = envelope.payload as GbpReviewRepliedPayload;
      return {
        eventId: envelope.id,
        eventType: envelope.type,
        title: {
          key: "app_google-business-profile_admin.events.reviewReplied.title" satisfies GoogleBusinessProfileAdminAllKeys,
        },
        description: {
          key: "app_google-business-profile_admin.events.reviewReplied.description" satisfies GoogleBusinessProfileAdminAllKeys,
          args: { author: payload.review?.author ?? "" },
        },
        link: `/dashboard/google-business-profile/reviews?review=${encodeURIComponent(payload.reviewId)}`,
        source: envelope.source,
      };
    }),
    activityEvent(GBP_REVIEW_REPLY_UPDATED_EVENT_TYPE, (envelope) => {
      const payload = envelope.payload as GbpReviewRepliedPayload;
      return {
        eventId: envelope.id,
        eventType: envelope.type,
        title: {
          key: "app_google-business-profile_admin.events.reviewReplyUpdated.title" satisfies GoogleBusinessProfileAdminAllKeys,
        },
        description: {
          key: "app_google-business-profile_admin.events.reviewReplyUpdated.description" satisfies GoogleBusinessProfileAdminAllKeys,
          args: { author: payload.review?.author ?? "" },
        },
        link: `/dashboard/google-business-profile/reviews?review=${encodeURIComponent(payload.reviewId)}`,
        source: envelope.source,
      };
    }),
    syncEvent(GBP_POSTS_UPDATED_EVENT_TYPE),
    syncEvent(GBP_PERFORMANCE_UPDATED_EVENT_TYPE),
  ],
};
