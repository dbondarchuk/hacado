"use client";

import { appsApi } from "@hacado/api-sdk/admin/apps";
import { useI18n } from "@hacado/i18n/client";
import { AppSetupProps, ConnectedApp } from "@hacado/types/apps";
import {
  ConnectedAppNameAndLogo,
  ConnectedAppStatusMessage,
} from "@hacado/ui-admin/connected-app-properties";
import { Button } from "@hacado/ui/button";
import { Spinner } from "@hacado/ui/spinner";
import React from "react";
import { InstagramApp } from "./app";
import {
  InstagramAdminAllKeys,
  InstagramAdminKeys,
  instagramAdminNamespace,
  InstagramAdminNamespace,
} from "./translations/types";

export const InstagramAppSetup: React.FC<AppSetupProps> = ({
  onSuccess,
  onError,
  appId: existingAppId,
}) => {
  const t = useI18n<InstagramAdminNamespace, InstagramAdminKeys>(
    instagramAdminNamespace,
  );

  const [isLoading, setIsLoading] = React.useState(false);
  const [app, setApp] = React.useState<ConnectedApp | undefined>(undefined);
  const [timer, setTimer] = React.useState<NodeJS.Timeout>();

  const getStatus = async (appId: string) => {
    const status = await appsApi.getAppStatus(appId);
    setApp(() => status);

    if (status.status === "pending") {
      const id = setTimeout(() => getStatus(appId), 1000);
      setTimer(id);
      return;
    }

    setIsLoading(false);

    if (status.status === "connected") {
      onSuccess(appId);
      return;
    }

    onError(status.statusText);
  };

  React.useEffect(() => {
    return () => {
      if (timer) clearTimeout(timer);
    };
  }, [timer]);

  const connectApp = async () => {
    try {
      setIsLoading(true);

      let appId: string;
      if (app?._id || existingAppId) {
        appId = (app?._id || existingAppId)!;
        await appsApi.setAppStatus(appId, {
          status: "pending",
          statusText:
            "app_instagram_admin.form.pendingAuthorization" satisfies InstagramAdminAllKeys,
        });
      } else {
        appId = await appsApi.addNewApp(InstagramApp.name);
      }

      const loginUrl = await appsApi.getAppLoginUrl(appId);

      getStatus(appId);
      window.open(loginUrl, "_blank", "popup=true");
    } catch (e: any) {
      onError(e?.message);
      setIsLoading(false);
    }
  };

  return (
    <>
      <p className="text-sm text-muted-foreground mb-4">
        {t("form.professionalAccountHint")}
      </p>
      <div className="flex items-center gap-4">
        <Button
          type="button"
          variant="default"
          onClick={connectApp}
          disabled={isLoading}
          className="inline-flex gap-2 items-center w-full"
        >
          {isLoading && <Spinner />}
          <span className="inline-flex gap-2 items-center">
            {t.rich(existingAppId ? "form.reconnect" : "form.connect", {
              app: () => (
                <ConnectedAppNameAndLogo appName={InstagramApp.name} />
              ),
            })}
          </span>
        </Button>
      </div>
      {app && (
        <ConnectedAppStatusMessage
          status={app.status}
          statusText={app.statusText}
        />
      )}
    </>
  );
};
