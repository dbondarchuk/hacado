"use client";

import { useI18n } from "@hacado/i18n/client";
import type { ComplexAppPageProps } from "@hacado/types/apps";
import { PageHeader } from "@hacado/ui-admin/page-header";
import {
  ResponsiveTabsList,
  TabsContent,
  TabsTrigger,
  TabsViaUrl,
} from "@hacado/ui/tabs";
import { GoogleBusinessProfileLocationGate } from "../components/location-gate";
import { GoogleBusinessProfileListingPanel } from "../listing/listing-panel";
import { GoogleBusinessProfilePerformancePanel } from "../performance/performance-panel";
import { GoogleBusinessProfilePhotosPanel } from "../photos/photos-panel";
import { GoogleBusinessProfilePostsPanel } from "../posts/posts-panel";
import { GoogleBusinessProfileReviewsPanel } from "../reviews/reviews-panel";
import { GoogleBusinessProfileSettingsPanel } from "../settings/settings-panel";
import {
  GoogleBusinessProfileAdminKeys,
  GoogleBusinessProfileAdminNamespace,
  googleBusinessProfileAdminNamespace,
} from "../translations/types";

const TABS = [
  "performance",
  "reviews",
  "posts",
  "photos",
  "listing",
  "settings",
] as const;

function firstSearchParam(
  searchParams: ComplexAppPageProps["searchParams"],
  key: string,
) {
  const raw = searchParams?.[key];
  return Array.isArray(raw) ? raw[0] : raw;
}

type GoogleBusinessProfileTab = (typeof TABS)[number];

function isTab(value: string | undefined): value is GoogleBusinessProfileTab {
  return TABS.includes(value as GoogleBusinessProfileTab);
}

function tabFromSearchParams(
  searchParams: ComplexAppPageProps["searchParams"],
  fallback: GoogleBusinessProfileTab,
): GoogleBusinessProfileTab {
  const raw = searchParams?.activeTab;
  const value = Array.isArray(raw) ? raw[0] : raw;
  return isTab(value) ? value : fallback;
}

export const GoogleBusinessProfileMainPage = ({
  appId,
  defaultTab = "performance",
  searchParams,
}: Pick<ComplexAppPageProps, "appId" | "searchParams"> & {
  defaultTab?: GoogleBusinessProfileTab;
}) => {
  const t = useI18n<
    GoogleBusinessProfileAdminNamespace,
    GoogleBusinessProfileAdminKeys
  >(googleBusinessProfileAdminNamespace);

  const fallback = isTab(defaultTab) ? defaultTab : "performance";
  const initialTab = tabFromSearchParams(searchParams, fallback);

  return (
    <TabsViaUrl
      defaultValue={initialTab}
      className="flex min-w-0 flex-1 flex-col gap-4"
    >
      <PageHeader
        text={t("app.pages.main.description")}
        innerClassName="max-md:flex-col max-md:gap-0"
        titleClassName="max-md:w-full max-md:max-w-full"
        actionsClassName="max-md:w-full max-md:max-w-full"
        actions={
          <ResponsiveTabsList
            variant="line"
            dontScrollIntoView
            className="min-w-0 border-b-0"
          >
            <TabsTrigger value="performance">
              {t("app.pages.performance.label")}
            </TabsTrigger>
            <TabsTrigger value="reviews">
              {t("app.pages.reviews.label")}
            </TabsTrigger>
            <TabsTrigger value="posts">
              {t("app.pages.posts.label")}
            </TabsTrigger>
            <TabsTrigger value="photos">
              {t("app.pages.photos.label")}
            </TabsTrigger>
            <TabsTrigger value="listing">
              {t("app.pages.listing.label")}
            </TabsTrigger>
            <TabsTrigger value="settings">
              {t("app.pages.settings.label")}
            </TabsTrigger>
          </ResponsiveTabsList>
        }
      />
      <GoogleBusinessProfileLocationGate appId={appId}>
        <TabsContent value="performance" className="mt-0">
          <GoogleBusinessProfilePerformancePanel
            appId={appId}
            showTitle={false}
          />
        </TabsContent>
        <TabsContent value="reviews" className="mt-0">
          <GoogleBusinessProfileReviewsPanel
            appId={appId}
            reviewId={firstSearchParam(searchParams, "review")}
          />
        </TabsContent>
        <TabsContent value="posts" className="mt-0">
          <GoogleBusinessProfilePostsPanel appId={appId} />
        </TabsContent>
        <TabsContent value="photos" className="mt-0">
          <GoogleBusinessProfilePhotosPanel appId={appId} />
        </TabsContent>
        <TabsContent value="listing" className="mt-0">
          <GoogleBusinessProfileListingPanel appId={appId} />
        </TabsContent>
        <TabsContent value="settings" className="mt-0">
          <GoogleBusinessProfileSettingsPanel appId={appId} />
        </TabsContent>
      </GoogleBusinessProfileLocationGate>
    </TabsViaUrl>
  );
};
