import { App } from "@hacado/types/apps";
import { BillingPlanTier } from "@hacado/types/billing";
import { INSTAGRAM_APP_NAME } from "./const";
import { InstagramLogo } from "./logo";
import {
  InstagramAdminKeys,
  InstagramAdminNamespace,
} from "./translations/types";

export const InstagramApp: App<InstagramAdminNamespace, InstagramAdminKeys> = {
  name: INSTAGRAM_APP_NAME,
  displayName: "app_instagram_admin.app.displayName",
  scope: ["asset-provider", "ui-components", "scheduled"],
  type: "oauth",
  target: "company",
  category: ["apps.categories.content"],
  Logo: ({ className }) => <InstagramLogo className={className} />,
  isFeatured: true,
  isBeta: true,
  dontAllowMultiple: false,
  minimumPlanTier: BillingPlanTier.Solo,
  description: {
    text: "app_instagram_admin.app.description",
  },
};
