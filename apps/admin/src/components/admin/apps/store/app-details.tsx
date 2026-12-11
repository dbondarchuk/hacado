import { getSession } from "@/app/utils";
import { sessionCanInstallApp } from "@/lib/billing/subscription-plan-access";
import { AvailableApps } from "@hacado/app-store";
import { AppImages } from "@hacado/app-store/images";
import { getI18nAsync } from "@hacado/i18n/server";
import { getAppScopeUsage } from "@hacado/types/apps";
import type { SessionUser } from "@hacado/types/users";
import { ConnectedAppNameAndLogo } from "@hacado/ui-admin/connected-app-properties";
import { Alert, AlertDescription } from "@hacado/ui/alert";
import { Badge } from "@hacado/ui/badge";
import { Button } from "@hacado/ui/button";
import {
  Carousel,
  CarouselContent,
  CarouselItem,
  CarouselNext,
  CarouselPrevious,
} from "@hacado/ui/carousel";
import { Markdown } from "@hacado/ui/markdown";
import { canInstallApp } from "@hacado/utils/app-access";
import { TriangleAlert } from "lucide-react";
import { redirect } from "next/navigation";
import React from "react";
import { AddOrUpdateAppButton } from "../add-or-update-app-dialog";
import { getInstalledApps } from "./actions";
import { AppEventSubscriptionsDialog } from "./app-event-subscriptions-dialog";
import { AppInstallUpgradeHint } from "./app-install-upgrade-hint";
import { InstallComplexAppButton } from "./install-complex-app-button";

export type AppDetailsProps = {
  appName: string;
};

export const AppDetails: React.FC<AppDetailsProps> = async ({ appName }) => {
  const app = AvailableApps[appName];
  const installed = await getInstalledApps(appName);
  const session = await getSession();
  const target = app?.target ?? "company";
  const canInstall =
    !!session &&
    !!app &&
    canInstallApp(session.user as SessionUser, app) &&
    sessionCanInstallApp(session, appName);

  if (!canInstall && installed.length === 0) {
    redirect("/dashboard/apps/store");
  }

  const t = await getI18nAsync();
  const alreadyInstalled = app.dontAllowMultiple && installed.length > 0;
  const images = AppImages[app.name] ?? [];

  const installButton =
    app.type !== "complex" && app.type !== "system" ? (
      <AddOrUpdateAppButton appType={app.name} installBlocked={!canInstall}>
        <Button
          variant="default"
          size="sm"
          disabled={!canInstall || alreadyInstalled}
          className="w-full sm:w-auto"
        >
          {alreadyInstalled
            ? t("apps.common.alreadyInstalled")
            : t("apps.common.addApp")}
        </Button>
      </AddOrUpdateAppButton>
    ) : (
      <InstallComplexAppButton
        appName={appName}
        installed={installed.length}
        installBlocked={!canInstall}
        className="w-full sm:w-auto"
        size="sm"
      />
    );

  return (
    <div className="flex min-w-0 w-full flex-col gap-6 mt-4">
      <div className="flex min-w-0 flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <ConnectedAppNameAndLogo
          appName={app.name}
          className="min-w-0"
          nameClassName="truncate text-xl font-medium tracking-tight text-foreground md:text-2xl"
          logoClassName="size-9 shrink-0 md:size-10"
        />
        <div className="flex w-full shrink-0 flex-col gap-2 sm:w-auto sm:items-end">
          {installButton}
        </div>
      </div>

      {app.isBeta ? (
        <Alert variant="warning" className="flex gap-3">
          <TriangleAlert className="mt-0.5 size-4 shrink-0 text-amber-600 dark:text-amber-400" />
          <AlertDescription className="[&_a]:underline">
            <Markdown markdown={t("apps.common.betaNotice")} prose="none" />
          </AlertDescription>
        </Alert>
      ) : null}

      {!canInstall ? (
        <div className="rounded-md border border-border bg-muted/40 px-4 py-3">
          <AppInstallUpgradeHint />
        </div>
      ) : null}

      <div className="flex min-w-0 flex-wrap items-center gap-1.5">
        {app.isFeatured ? (
          <Badge size="sm" variant="default">
            {t("apps.common.featured")}
          </Badge>
        ) : null}
        {app.isBeta ? (
          <Badge size="sm" variant="warning">
            {t("apps.common.beta")}
          </Badge>
        ) : null}
        <Badge size="sm" variant="secondary">
          {target === "member"
            ? t("apps.target.member")
            : t("apps.target.company")}
        </Badge>
        {app.scope.map((scope) => {
          const usage = getAppScopeUsage(scope);
          const scopeLabel = t.has(`apps.scopes.${scope}` as any)
            ? t(`apps.scopes.${scope}` as any)
            : scope;

          const usageLabel =
            usage === "member"
              ? t("apps.target.member")
              : usage === "company"
                ? t("apps.target.company")
                : null;

          return (
            <Badge
              key={scope}
              size="sm"
              variant="secondary"
              className="capitalize"
            >
              {scopeLabel}
              {usageLabel ? ` · ${usageLabel}` : null}
            </Badge>
          );
        })}
        {!!app.subscribeTo?.length ? (
          <AppEventSubscriptionsDialog
            patterns={[...app.subscribeTo].sort()}
            triggerLabel={t(
              "apps.common.eventSubscriptions.viewPatterns" as any,
            )}
            title={t("apps.common.eventSubscriptions.modalTitle" as any)}
            description={t(
              "apps.common.eventSubscriptions.modalDescription" as any,
            )}
          />
        ) : null}
      </div>

      <div className="grid min-w-0 grid-cols-1 gap-6 lg:grid-cols-2 lg:items-start">
        <div className="min-w-0">
          <Markdown markdown={t(app.description.text)} className="max-w-full" />
        </div>

        {images.length > 0 ? (
          <Carousel
            opts={{
              align: "start",
              loop: true,
            }}
            className="w-full min-w-0"
          >
            <div className="mb-3 flex items-center justify-end gap-2">
              <CarouselPrevious className="relative top-0 left-0 translate-y-0 rounded-none border-none" />
              <CarouselNext className="relative top-0 right-0 translate-y-0 rounded-none border-none" />
            </div>
            <CarouselContent>
              {images.map((image, index) => (
                <CarouselItem key={index}>
                  <div className="overflow-hidden rounded-xl border bg-muted/20">
                    <img
                      src={image}
                      width={800}
                      height={400}
                      alt={t(app.displayName)}
                      className="mx-auto max-h-80 w-full object-contain"
                    />
                  </div>
                </CarouselItem>
              ))}
            </CarouselContent>
          </Carousel>
        ) : null}
      </div>
    </div>
  );
};
