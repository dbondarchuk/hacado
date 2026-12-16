import { App } from "@hacado/types/apps";
import { BillingPlanTier } from "@hacado/types/billing";
import { FileText } from "lucide-react";
import { BLOG_APP_NAME } from "./const";
import { BlogAdminKeys } from "./translations/types";

export const BlogApp: App<"app_blog_admin", BlogAdminKeys> = {
  name: BLOG_APP_NAME,
  displayName: "app_blog_admin.app.displayName",
  category: ["apps.categories.content"],
  scope: [
    "ui-components",
    "sitemap-items-provider",
    "dashboard-notifier",
    "quick-link-provider",
    "command-search-provider",
    "page-seo-arguments-provider",
    "ai-tools-provider",
    "ai-agent-provider",
    "avo-insight-material-provider",
    "avo-insight-provider",
  ],
  type: "complex",
  target: "company",
  Logo: ({ className }) => <FileText className={className} />,
  isFeatured: true,
  isHidden: false,
  dontAllowMultiple: true,
  minimumPlanTier: BillingPlanTier.Solo,
  description: {
    text: "app_blog_admin.app.description",
  },
  settingsHref: "blog/settings",
};
