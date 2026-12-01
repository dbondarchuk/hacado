"use client";

import { AvailableApps } from "@hacado/app-store";
import { useI18n } from "@hacado/i18n/client";
import { ConnectedApp, ConnectedAppStatus } from "@hacado/types/apps";
import {
  AppName,
  ConnectedAppAccount,
  ConnectedAppStatusMessage,
} from "@hacado/ui-admin/connected-app-properties";
import { MobileRowCard } from "@hacado/ui-admin/data-table";
import { Badge, type BadgeProps } from "@hacado/ui/badge";
import { Button } from "@hacado/ui/button";
import { Link } from "@hacado/ui/link";
import { RefreshCcw, Unplug } from "lucide-react";
import { AddOrUpdateAppButton } from "./add-or-update-app-dialog";
import { DeleteAppButton } from "./delete-app-button";

const STATUS_BADGE_VARIANT: Record<
  ConnectedAppStatus,
  NonNullable<BadgeProps["variant"]>
> = {
  connected: "success",
  pending: "warning",
  failed: "error",
};

function hasConnectedAppAccount(account: ConnectedApp["account"]) {
  if (!account) return false;
  if ("targetAppName" in account) return true;

  return Boolean(
    ("serverUrl" in account && account.serverUrl) ||
      account.username ||
      account.additional,
  );
}

export type ConnectedAppRowProps = {
  app: ConnectedApp;
};

export const ConnectedAppRow: React.FC<ConnectedAppRowProps> = ({ app }) => {
  const appDescriptor = AvailableApps[app.name];
  const t = useI18n("apps");
  const updateText = t("common.updateApp");
  const disconnectText = t("common.disconnectApp");
  const Logo = appDescriptor.Logo;
  const showAccount = hasConnectedAppAccount(app.account);

  const updateAction =
    appDescriptor.type === "complex" && appDescriptor.settingsHref ? (
      <Link
        button
        href={`/dashboard/${appDescriptor.settingsHref}`}
        variant="secondary"
        size="sm"
      >
        <RefreshCcw />
        <span className="">{updateText}</span>
      </Link>
    ) : (
      <AddOrUpdateAppButton app={app}>
        <Button variant="secondary" size="sm" aria-label={updateText}>
          <RefreshCcw />
          <span className="">{updateText}</span>
        </Button>
      </AddOrUpdateAppButton>
    );

  return (
    <MobileRowCard
      select={<Logo className="size-4 shrink-0 text-foreground" />}
      title={<AppName appName={app.name} className="block truncate" />}
      status={
        <Badge size="sm" variant={STATUS_BADGE_VARIANT[app.status]}>
          {t(`status.${app.status}`)}
        </Badge>
      }
      footer={
        <div className="ml-auto flex min-w-0 shrink-0 items-center gap-1.5">
          {updateAction}
          <DeleteAppButton appId={app._id}>
            <Button variant="destructive" size="sm" aria-label={disconnectText}>
              <Unplug />
              <span className="">{disconnectText}</span>
            </Button>
          </DeleteAppButton>
        </div>
      }
    >
      {showAccount ? (
        <div className="flex min-w-0 flex-col gap-1">
          <p className="text-xs font-medium uppercase tracking-wide">
            {t("installedApps.account")}
          </p>
          <ConnectedAppAccount account={app.account} className="break-words" />
        </div>
      ) : null}
      <div
        className={
          showAccount
            ? "mt-1 flex min-w-0 flex-col gap-1 border-t pt-2"
            : "flex min-w-0 flex-col gap-1"
        }
      >
        <p className="text-xs font-medium uppercase tracking-wide">
          {t("installedApps.status")}
        </p>
        <ConnectedAppStatusMessage
          status={app.status}
          statusText={app.statusText}
          className="break-words whitespace-pre-wrap"
        />
      </div>
    </MobileRowCard>
  );
};
