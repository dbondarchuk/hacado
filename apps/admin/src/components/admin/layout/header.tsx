import { getSession, getWebsiteUrl } from "@/app/utils";
import { AvoHeaderButton } from "@/components/admin/avo";
import { getI18nAsync } from "@hacado/i18n/server";
import { Link } from "@hacado/ui/link";
import { Separator } from "@hacado/ui/separator";
import { SidebarTrigger } from "@hacado/ui/sidebar";
import { canReadActivity } from "@hacado/utils/permissions";
import { Globe2 } from "lucide-react";
import { ActivityFeedHeaderButton } from "./activity-feed-header-button";
import { BreadcrumbsRender } from "./breadcrumbs";
import { CommandPaletteTrigger } from "./command-palette";
import { HeaderHomeAware } from "./header-home-aware";
import ThemeToggle from "./theme-toggle/theme-toggle";

export default async function Header({}: {}) {
  const t = await getI18nAsync("admin");
  const websiteUrl = await getWebsiteUrl();
  const session = await getSession();
  const showActivity = canReadActivity(session?.user);

  return (
    <header className="@container/admin-header sticky inset-x-0 top-0 z-10 w-full bg-background/80 backdrop-blur-sm border-b border-border/70">
      <nav className="flex items-center justify-between px-4 lg:px-8 py-2.5">
        <div className="flex items-center gap-2 min-w-0 w-full">
          <SidebarTrigger
            className="-ml-2 h-7 w-7 rounded-full border border-border/60 bg-background flex-shrink-0"
            iconSize={14}
          />
          <HeaderHomeAware>
            <Separator orientation="vertical" className="mr-2 h-4" />
            <BreadcrumbsRender />
          </HeaderHomeAware>
        </div>

        <div className="flex items-center gap-1.5">
          <CommandPaletteTrigger />
          <AvoHeaderButton />
          {showActivity ? <ActivityFeedHeaderButton /> : null}
          <ThemeToggle />
          <Link
            href={websiteUrl}
            target="_blank"
            button
            size="sm"
            variant="outline"
            aria-label={t("navigation.viewWebsite")}
            className="inline-flex items-center gap-1.5 rounded-full border-border/70 text-muted-foreground hover:text-foreground"
          >
            <Globe2 strokeWidth={1.5} className="size-4 shrink-0" />
            <span className="hidden @[768px]/admin-header:inline text-sm leading-none">
              {t("navigation.viewWebsite")}
            </span>
          </Link>
        </div>
      </nav>
    </header>
  );
}
