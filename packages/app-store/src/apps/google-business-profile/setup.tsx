"use client";

import { appsApi } from "@hacado/api-sdk/admin/apps";
import { useI18n } from "@hacado/i18n/client";
import { AppSetupProps, ConnectedApp } from "@hacado/types/apps";
import {
  ConnectedAppNameAndLogo,
  ConnectedAppStatusMessage,
} from "@hacado/ui-admin/connected-app-properties";
import { Button } from "@hacado/ui/button";
import { Combobox } from "@hacado/ui/combobox";
import { Label } from "@hacado/ui/label";
import { toast, toastPromise } from "@hacado/ui/sonner";
import { Spinner } from "@hacado/ui/spinner";
import React from "react";
import { GoogleBusinessProfileApp } from "./app";
import type { GbpLocationListItem } from "./models";
import {
  GoogleBusinessProfileAdminAllKeys,
  GoogleBusinessProfileAdminKeys,
  GoogleBusinessProfileAdminNamespace,
  googleBusinessProfileAdminNamespace,
} from "./translations/types";

const REQUIRES_LOCATION =
  "app_google-business-profile_admin.statusText.requires_location" satisfies GoogleBusinessProfileAdminAllKeys;

type LocationSettings = {
  accountName?: string;
  locationName?: string;
  title?: string;
};

function statusTextKey(
  statusText: ConnectedApp["statusText"],
): string | undefined {
  if (typeof statusText === "string") return statusText;
  if (statusText && typeof statusText === "object" && "key" in statusText) {
    return statusText.key;
  }

  return undefined;
}

function isAwaitingLocation(app: ConnectedApp): boolean {
  return (
    app.status === "pending" &&
    statusTextKey(app.statusText) === REQUIRES_LOCATION
  );
}

function isAuthorizing(app: ConnectedApp): boolean {
  return app.status === "pending" && !isAwaitingLocation(app);
}

function canConfigure(app: ConnectedApp): boolean {
  return !isAuthorizing(app);
}

export const GoogleBusinessProfileAppSetup: React.FC<AppSetupProps> = ({
  onSuccess,
  onError,
  appId: existingAppId,
}) => {
  const t = useI18n<
    GoogleBusinessProfileAdminNamespace,
    GoogleBusinessProfileAdminKeys
  >(googleBusinessProfileAdminNamespace);

  const [isConnecting, setIsConnecting] = React.useState(false);
  const [isBusy, setIsBusy] = React.useState(false);
  const [app, setApp] = React.useState<ConnectedApp | undefined>(undefined);
  const [timer, setTimer] = React.useState<NodeJS.Timeout>();
  const [locations, setLocations] = React.useState<GbpLocationListItem[]>([]);
  const [selectedLocation, setSelectedLocation] = React.useState("");

  const showConfig = !!app && canConfigure(app);
  const appId = showConfig ? (app._id ?? existingAppId) : undefined;

  React.useEffect(() => {
    if (!appId) return;

    const load = async () => {
      setIsBusy(true);
      try {
        const [locationList, selected] = await Promise.all([
          appsApi.callAdminApp<GbpLocationListItem[]>(appId, "locations", {
            method: "GET",
          }),
          appsApi.callAdminApp<LocationSettings>(appId, "location", {
            method: "GET",
          }),
        ]);

        setLocations(locationList ?? []);

        if (selected?.locationName) {
          setSelectedLocation(selected.locationName);
        } else if (locationList?.[0]) {
          setSelectedLocation(locationList[0].locationName);
        }
      } catch (error) {
        console.error(error);
        toast.error(t("toast.location_list_error"));
      } finally {
        setIsBusy(false);
      }
    };

    void load();
  }, [appId, t]);

  const getStatus = async (id: string) => {
    const status = await appsApi.getAppStatus(id);
    setApp(() => status);

    if (isAuthorizing(status)) {
      const timeoutId = setTimeout(() => getStatus(id), 1000);
      setTimer(timeoutId);
      return;
    }

    setIsConnecting(false);
    onSuccess(id, true);
  };

  React.useEffect(() => {
    if (!existingAppId) return;

    void appsApi.getAppStatus(existingAppId).then(setApp);
  }, [existingAppId]);

  React.useEffect(() => {
    return () => {
      if (timer) clearTimeout(timer);
    };
  }, [timer]);

  const connectApp = async () => {
    try {
      setIsConnecting(true);
      let id: string;
      if (app?._id || existingAppId) {
        id = (app?._id || existingAppId)!;
        await appsApi.setAppStatus(id, {
          status: "pending",
          statusText:
            "app_google-business-profile_admin.form.pendingAuthorization" satisfies GoogleBusinessProfileAdminAllKeys,
        });
      } else {
        id = await appsApi.addNewApp(GoogleBusinessProfileApp.name);
      }

      const loginUrl = await appsApi.getAppLoginUrl(id);
      getStatus(id);
      window.open(loginUrl, "_blank", "popup=true");
    } catch (error: unknown) {
      onError(error instanceof Error ? error.message : String(error));
      setIsConnecting(false);
    }
  };

  const saveLocation = async (locationName: string) => {
    if (!appId) return;

    const location = locations.find(
      (item) => item.locationName === locationName,
    );

    if (!location) return;

    setIsBusy(true);
    try {
      await toastPromise(
        appsApi.callAdminApp(appId, "location", {
          method: "PUT",
          data: { location },
        }),
        {
          success: t("toast.changes_saved"),
          error: t("toast.request_error"),
        },
      );

      const status = await appsApi.getAppStatus(appId);
      setApp(status);
      onSuccess(appId, true);
    } finally {
      setIsBusy(false);
    }
  };

  return (
    <>
      <div className="flex items-center gap-4">
        <Button
          type="button"
          variant="default"
          onClick={connectApp}
          disabled={isConnecting}
          className="inline-flex gap-2 items-center w-full"
        >
          {isConnecting && <Spinner />}
          <span className="inline-flex gap-2 items-center">
            {t.rich(existingAppId ? "form.reconnect" : "form.connect", {
              app: () => (
                <ConnectedAppNameAndLogo
                  appName={GoogleBusinessProfileApp.name}
                />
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
      {showConfig && appId && (
        <div className="flex flex-col gap-4 w-full mt-4 border-t pt-4">
          <div className="flex flex-col gap-2">
            <Label>{t("form.selectLocation.label")}</Label>
            <Combobox
              values={locations.map((location) => ({
                value: location.locationName,
                label: `${location.title}${location.address ? ` — ${location.address}` : ""}`,
              }))}
              disabled={isBusy || locations.length === 0}
              className="flex w-full font-normal text-base"
              searchLabel={t("form.selectLocation.searchLabel")}
              value={selectedLocation}
              onItemSelect={(value) => {
                setSelectedLocation(value);
                void saveLocation(value);
              }}
            />
            <p className="text-xs text-muted-foreground">
              {t("form.selectLocation.hint")}
            </p>
          </div>
        </div>
      )}
    </>
  );
};
