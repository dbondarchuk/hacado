"use client";

import { appsApi } from "@hacado/api-sdk/admin/apps";
import { useI18n } from "@hacado/i18n/client";
import { AppSetupProps, ConnectedApp } from "@hacado/types/apps";
import type {
  CriticalAction,
  SensitiveLevel,
} from "@hacado/types/auth/sensitive-action";
import { useSensitiveAction } from "@hacado/ui-admin-kit/payments";
import {
  ConnectedAppNameAndLogo,
  ConnectedAppStatusMessage,
} from "@hacado/ui-admin/connected-app-properties";
import { SwitchCardFormItem } from "@hacado/ui-admin/switch-card-form-item";
import { Button } from "@hacado/ui/button";
import { DurationInput } from "@hacado/ui/duration-input";
import {
  Form,
  FormControl,
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@hacado/ui/form";
import { Spinner } from "@hacado/ui/spinner";
import React from "react";
import { useConnectedAppSetup } from "../../hooks/use-connected-app-setup";
import { SquareApp } from "./app";
import { squareSyncSettingsRequestSchema } from "./models";
import {
  SquareAdminAllKeys,
  SquareAdminKeys,
  squareAdminNamespace,
  SquareAdminNamespace,
} from "./translations/types";

function isNeedsReauthError(
  error: unknown,
): error is InstanceType<typeof appsApi.NeedsReauthError> {
  if (error instanceof appsApi.NeedsReauthError) return true;

  return (
    error instanceof Error &&
    error.name === "NeedsReauthError" &&
    "action" in error
  );
}

export const SquareAppSetup: React.FC<AppSetupProps> = ({
  onSuccess,
  onError,
  appId: existingAppId,
}) => {
  const t = useI18n<SquareAdminNamespace, SquareAdminKeys>(
    squareAdminNamespace,
  );

  const { requireSensitiveAction } = useSensitiveAction();

  const [isConnecting, setIsConnecting] = React.useState(false);
  const [app, setApp] = React.useState<ConnectedApp | undefined>(undefined);
  const [timer, setTimer] = React.useState<NodeJS.Timeout>();

  const connectedAppId =
    app?.status === "connected" ? (app._id ?? existingAppId) : existingAppId;

  const {
    form,
    isLoading: isSavingSync,
    isValid,
    onSubmit,
    appStatus: syncSaveStatus,
  } = useConnectedAppSetup({
    appId: connectedAppId,
    appName: SquareApp.name,
    processDataForSubmit: (data) => ({
      route: "configuration",
      method: "PUT",
      data,
    }),
    schema: squareSyncSettingsRequestSchema,
    successText: t("form.inStoreSync.saveSuccess"),
    errorText: t("form.inStoreSync.saveError"),
    onSuccess,
    onError,
  });

  const isInStoreSyncEnabled = form.watch("enableInStoreSync");

  const getStatus = async (appId: string) => {
    const status = await appsApi.getAppStatus(appId);
    setApp(() => status);

    if (status.status === "pending") {
      const id = setTimeout(() => getStatus(appId), 1000);
      setTimer(id);
      return;
    }

    setIsConnecting(false);

    if (status.status === "connected") {
      // Keep open so in-store sync settings can be configured after OAuth.
      onSuccess(appId, true);
      return;
    }

    onError(status.statusText);
  };

  React.useEffect(() => {
    if (!existingAppId) {
      return;
    }

    void appsApi.getAppStatus(existingAppId).then(setApp);
  }, [existingAppId]);

  React.useEffect(() => {
    return () => {
      if (timer) {
        clearTimeout(timer);
      }
    };
  }, [timer]);

  const connectApp = async () => {
    try {
      setIsConnecting(true);

      let appId: string;
      if (app?._id || existingAppId) {
        appId = (app?._id || existingAppId)!;
      } else {
        appId = await appsApi.addNewApp(SquareApp.name);
      }

      // Gate reconnect while status is still "connected" / account present.
      // Only mark pending after login-url is allowed.
      const loginUrl = await appsApi.getAppLoginUrl(appId);

      if (app?._id || existingAppId) {
        await appsApi.setAppStatus(appId, {
          status: "pending",
          statusText:
            "app_square_admin.form.pendingAuthorization" satisfies SquareAdminAllKeys,
        });
      }

      getStatus(appId);
      window.open(loginUrl, "_blank", "popup=true");
    } catch (e: unknown) {
      if (isNeedsReauthError(e)) {
        requireSensitiveAction(
          {
            level: (e.level as SensitiveLevel) || "critical",
            action: (e.action as CriticalAction) || "payment-reconnect",
            resourceId: e.resourceId || existingAppId || app?._id,
          },
          () => void connectApp(),
        );

        setIsConnecting(false);
        return;
      }

      onError(e instanceof Error ? e.message : String(e));
      setIsConnecting(false);
    }
  };

  const isConnected = app?.status === "connected";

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
              app: () => <ConnectedAppNameAndLogo appName={SquareApp.name} />,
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
      {isConnected && connectedAppId && (
        <Form {...form}>
          <form
            onSubmit={form.handleSubmit(onSubmit)}
            className="w-full mt-4 border-t pt-4"
          >
            <div className="flex flex-col items-center gap-4">
              <FormField
                control={form.control}
                name="enableInStoreSync"
                render={({ field }) => (
                  <SwitchCardFormItem
                    label={t("form.inStoreSync.label")}
                    description={t("form.inStoreSync.description")}
                    checked={field.value ?? false}
                    onCheckedChange={field.onChange}
                    disabled={isSavingSync}
                  >
                    {isInStoreSyncEnabled && (
                      <FormField
                        control={form.control}
                        name="matchWindowMinutes"
                        render={({ field }) => (
                          <FormItem className="w-full">
                            <FormLabel>{t("form.matchWindow.label")}</FormLabel>
                            <FormControl>
                              <DurationInput
                                type="hours-minutes"
                                value={field.value ?? 0}
                                disabled={isSavingSync}
                                placeholderHours="2"
                                placeholderMinutes="0"
                                onBlur={field.onBlur}
                                onChange={(val) => {
                                  field.onChange(val ?? 0);
                                  field.onBlur();
                                }}
                              />
                            </FormControl>
                            <FormDescription>
                              {t("form.matchWindow.description")}
                            </FormDescription>
                            <FormMessage />
                          </FormItem>
                        )}
                      />
                    )}
                  </SwitchCardFormItem>
                )}
              />
              <Button
                disabled={isSavingSync || !isValid}
                type="submit"
                variant="default"
                className="inline-flex gap-2 items-center w-full"
              >
                {isSavingSync && <Spinner />}
                {t("form.inStoreSync.save")}
              </Button>
            </div>
          </form>
        </Form>
      )}
      {syncSaveStatus && (
        <ConnectedAppStatusMessage
          status={syncSaveStatus.status}
          statusText={syncSaveStatus.statusText}
        />
      )}
    </>
  );
};
