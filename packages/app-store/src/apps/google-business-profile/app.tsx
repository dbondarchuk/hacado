import { App } from "@hacado/types/apps";
import { BillingPlanTier } from "@hacado/types/billing";
import {
  ORGANIZATION_DOMAIN_CHANGED_EVENT_TYPE,
  SCHEDULE_CHANGED_EVENT_TYPE,
  SETTINGS_UPDATED_EVENT_TYPE,
} from "@hacado/types/events";
import { GOOGLE_BUSINESS_PROFILE_APP_NAME } from "./const";
import { GoogleBusinessProfileLogo } from "./logo";
import {
  GoogleBusinessProfileAdminKeys,
  GoogleBusinessProfileAdminNamespace,
} from "./translations/types";

export const GoogleBusinessProfileApp: App<
  GoogleBusinessProfileAdminNamespace,
  GoogleBusinessProfileAdminKeys
> = {
  name: GOOGLE_BUSINESS_PROFILE_APP_NAME,
  displayName: "app_google-business-profile_admin.app.displayName",
  scope: [
    "event-subscriber",
    "needs-attention-provider",
    "ui-components",
    "scheduled",
    "ai-tools-provider",
    "avo-insight-provider",
    "avo-insight-material-provider",
    "demo-arguments-provider",
    "template-arguments-provider",
    "page-seo-arguments-provider",
  ],
  subscribeTo: [
    SETTINGS_UPDATED_EVENT_TYPE,
    SCHEDULE_CHANGED_EVENT_TYPE,
    ORGANIZATION_DOMAIN_CHANGED_EVENT_TYPE,
  ],
  type: "oauth",
  target: "company",
  category: ["apps.categories.marketing", "apps.categories.content"],
  Logo: GoogleBusinessProfileLogo,
  isFeatured: false,
  isBeta: true,
  dontAllowMultiple: true,
  minimumPlanTier: BillingPlanTier.Solo,
  description: {
    text: "app_google-business-profile_admin.app.description",
  },
};
