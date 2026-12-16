"use client";
import { authClient } from "@/app/auth-client";
import { sessionCanInstallApp } from "@/lib/billing/subscription-plan-access";
import { AvailableApps } from "@hacado/app-store";
import { useI18n } from "@hacado/i18n/client";
import { App } from "@hacado/types/apps";
import { ConnectedAppNameAndLogo } from "@hacado/ui-admin/connected-app-properties";
import { PageHeader } from "@hacado/ui-admin/page-header";
import { Badge } from "@hacado/ui/badge";
import { Card, CardContent } from "@hacado/ui/card";
import {
  Carousel,
  CarouselContent,
  CarouselItem,
  CarouselNext,
  CarouselPrevious,
} from "@hacado/ui/carousel";
import { Input } from "@hacado/ui/input";
import { Link } from "@hacado/ui/link";
import { Markdown } from "@hacado/ui/markdown";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@hacado/ui/select";
import { canInstallApp } from "@hacado/utils/app-access";
import React from "react";

const ALL_CATEGORIES = "__all__";

export type AppStoreProps = {};

function useCanInstallApp() {
  const { data: session } = authClient.useSession();
  return React.useCallback(
    (app: App) => {
      if (!session?.user) return false;
      if (!canInstallApp(session.user as any, app)) return false;

      return sessionCanInstallApp(session as any, app.name);
    },
    [session],
  );
}

const AppCard: React.FC<{ app: App }> = ({ app }) => {
  const t = useI18n();

  return (
    <Card className="pt-4 h-full">
      <CardContent className="flex flex-col gap-4 h-full">
        <div className="flex flex-row justify-between items-center gap-2">
          <ConnectedAppNameAndLogo appName={app.name} />
          {app.isBeta ? (
            <Badge size="sm" variant="warning">
              {t("apps.common.beta")}
            </Badge>
          ) : null}
        </div>
        <div className="text-default mt-2 flex-grow text-base line-clamp-3">
          <Markdown
            markdown={t(app.description.text).split(/\n\s*\n/)[0]}
            prose="none"
          />
        </div>
        <Link
          href={`/dashboard/apps/store/${app.name}`}
          button
          variant="outline"
        >
          {t("apps.common.details")}
        </Link>
      </CardContent>
    </Card>
  );
};

export const AppStore: React.FC<AppStoreProps> = ({}) => {
  const tApps = useI18n("apps");
  const t = useI18n();
  const canInstallApp = useCanInstallApp();
  const apps = React.useMemo(
    () =>
      Object.values(AvailableApps).filter(
        (app) => !app.isHidden && canInstallApp(app),
      ),
    [canInstallApp],
  );

  const categories = React.useMemo(
    () => Array.from(new Set(apps.flatMap((app) => app.category))),
    [apps],
  );

  const [search, setSearch] = React.useState("");
  const [category, setCategory] = React.useState<string | undefined>(undefined);

  const filteredApps = React.useMemo(
    () =>
      apps.filter((app) => {
        if (
          category &&
          !app.category.some(
            (c) => c.toLocaleLowerCase() === category.toLocaleLowerCase(),
          )
        ) {
          return false;
        }

        if (search.length === 0) return true;

        const s = search.toLocaleLowerCase();
        return (
          app.name.toLocaleLowerCase().includes(s) ||
          app.displayName.toLocaleLowerCase().includes(s) ||
          app.category.some((c) => c.toLocaleLowerCase().includes(s)) ||
          app.description.text.toLocaleLowerCase().includes(s)
        );
      }),
    [apps, category, search],
  );

  return (
    <>
      <PageHeader
        text={tApps("common.addNewApps")}
        actions={
          <div className="flex justify-end py-2">
            <Input
              placeholder={tApps("common.search")}
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="h-8 max-w-96"
            />
          </div>
        }
      />
      <Carousel
        opts={{
          align: "start",
          loop: true,
        }}
        className="w-full"
      >
        <div className="flex flex-col gap-6 w-full">
          <div className="flex flex-row justify-between items-center">
            <div>
              <h2 className="text-emphasis mt-0 text-lg font-semibold leading-none">
                {tApps("common.mostPopular")}
              </h2>
            </div>
            <div className="flex flex-row gap-2 justify-end">
              <CarouselPrevious className="relative translate-y-0 rounded-none border-none left-0 top-0" />
              <CarouselNext className="relative translate-y-0 rounded-none border-none right-0 top-0" />
            </div>
          </div>
          <CarouselContent className="items-stretch w-0 min-w-full">
            {apps
              .filter((app) => app.isFeatured)
              .map((app) => (
                <CarouselItem
                  className="w-full md:basis-1/2 lg:basis-1/3"
                  key={app.name}
                >
                  <AppCard app={app} />
                </CarouselItem>
              ))}
          </CarouselContent>
        </div>
      </Carousel>
      <div className="flex flex-col gap-4">
        <div className="flex min-w-0 items-center justify-between gap-3">
          <h2 className="text-emphasis mt-0 shrink-0 text-lg font-semibold leading-none">
            {tApps("common.allApps")}
          </h2>
          <Select
            value={category ?? ALL_CATEGORIES}
            onValueChange={(value) =>
              setCategory(value === ALL_CATEGORIES ? undefined : value)
            }
          >
            <SelectTrigger
              size="sm"
              className="w-[11.5rem] shrink-0 px-2.5 text-sm"
            >
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={ALL_CATEGORIES}>
                {tApps("common.all")}
              </SelectItem>
              {categories.map((cat) => (
                <SelectItem key={cat} value={cat} className="capitalize">
                  {t(`${cat}`)}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {filteredApps.map((app) => (
            <AppCard app={app} key={app.name} />
          ))}
        </div>
      </div>
    </>
  );
};
