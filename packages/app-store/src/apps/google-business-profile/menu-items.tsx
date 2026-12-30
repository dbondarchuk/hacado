import { AppMenuItem } from "@hacado/types/apps";
import { MapPin } from "lucide-react";
import { GoogleBusinessProfileMainPage } from "./pages/main";
import {
  GoogleBusinessProfileAdminAllKeys,
  GoogleBusinessProfileAdminKeys,
  GoogleBusinessProfileAdminNamespace,
} from "./translations/types";

const GBP_PERMISSION = { resource: "app", action: "useCompany" } as const;

const gbpBreadcrumb: {
  title: GoogleBusinessProfileAdminAllKeys;
  link: string;
} = {
  title: "app_google-business-profile_admin.app.pages.main.label",
  link: "/dashboard/google-business-profile",
};

function hiddenTabItem(
  href: string,
  id: string,
  defaultTab:
    | "performance"
    | "reviews"
    | "posts"
    | "photos"
    | "listing"
    | "settings",
): AppMenuItem<
  GoogleBusinessProfileAdminNamespace,
  GoogleBusinessProfileAdminKeys
> {
  return {
    href,
    parent: "google-business-profile",
    id,
    isHidden: true,
    hideHeading: true,
    label:
      "app_google-business-profile_admin.app.pages.main.label" satisfies GoogleBusinessProfileAdminAllKeys,
    icon: <MapPin />,
    Page: (props) => (
      <GoogleBusinessProfileMainPage
        appId={props.appId}
        defaultTab={defaultTab}
        searchParams={props.searchParams}
      />
    ),
    pageBreadcrumbs: [gbpBreadcrumb],
    pageTitle:
      "app_google-business-profile_admin.app.pages.main.title" satisfies GoogleBusinessProfileAdminAllKeys,
    pageDescription:
      "app_google-business-profile_admin.app.pages.main.description" satisfies GoogleBusinessProfileAdminAllKeys,
    requiredPermission: GBP_PERMISSION,
  };
}

export const GoogleBusinessProfileMenuItems: AppMenuItem<
  GoogleBusinessProfileAdminNamespace,
  GoogleBusinessProfileAdminKeys
>[] = [
  {
    href: "google-business-profile",
    id: "google-business-profile",
    group: "website",
    order: 95,
    hideHeading: true,
    label:
      "app_google-business-profile_admin.app.pages.main.label" satisfies GoogleBusinessProfileAdminAllKeys,
    icon: <MapPin />,
    Page: (props) => (
      <GoogleBusinessProfileMainPage
        appId={props.appId}
        searchParams={props.searchParams}
      />
    ),
    pageBreadcrumbs: [gbpBreadcrumb],
    pageTitle:
      "app_google-business-profile_admin.app.pages.main.title" satisfies GoogleBusinessProfileAdminAllKeys,
    pageDescription:
      "app_google-business-profile_admin.app.pages.main.description" satisfies GoogleBusinessProfileAdminAllKeys,
    requiredPermission: GBP_PERMISSION,
  },
  hiddenTabItem(
    "google-business-profile/performance",
    "google-business-profile-performance",
    "performance",
  ),
  hiddenTabItem(
    "google-business-profile/reviews",
    "google-business-profile-reviews",
    "reviews",
  ),
  hiddenTabItem(
    "google-business-profile/posts",
    "google-business-profile-posts",
    "posts",
  ),
  hiddenTabItem(
    "google-business-profile/photos",
    "google-business-profile-photos",
    "photos",
  ),
  hiddenTabItem(
    "google-business-profile/listing",
    "google-business-profile-listing",
    "listing",
  ),
  hiddenTabItem(
    "google-business-profile/settings",
    "google-business-profile-settings",
    "settings",
  ),
];
