"use client";

import { authClient } from "@/app/auth-client";
import { AvailableApps } from "@hacado/app-store";
import { useI18n } from "@hacado/i18n/client";
import type { BaseAllKeys } from "@hacado/i18n/keys";
import { ComplexApp } from "@hacado/types/apps";
import {
  DefaultAppToInstallScope,
  defaultAppToInstallScopes,
} from "@hacado/types/configuration/apps";
import type { SessionUser } from "@hacado/types/users";
import { useSensitiveAction } from "@hacado/ui-admin-kit/payments";
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@hacado/ui/alert-dialog";
import { Button } from "@hacado/ui/button";
import { Checkbox } from "@hacado/ui/checkbox";
import { Label } from "@hacado/ui/label";
import { toast, toastPromise } from "@hacado/ui/sonner";
import { Spinner } from "@hacado/ui/spinner";
import { filterInstallDefaultScopesForUser } from "@hacado/utils/app-access";
import React from "react";
import {
  installComplexApp,
  setAppStatus,
  setDefaultAppByScope,
} from "./actions";

export const InstallComplexAppButton: React.FC<{
  appName: string;
  installed: number;
  installBlocked?: boolean;
  className?: string;
  size?: React.ComponentProps<typeof Button>["size"];
}> = ({ appName, installed, installBlocked = false, className, size }) => {
  const app = React.useMemo(() => AvailableApps[appName], [appName]);
  const t = useI18n("apps");
  const { data: session } = authClient.useSession();
  const [pendingDefaultPrompt, setPendingDefaultPrompt] = React.useState<{
    appId: string;
    scopes: DefaultAppToInstallScope[];
  } | null>(null);

  const [selectedScopes, setSelectedScopes] = React.useState<
    DefaultAppToInstallScope[]
  >([]);

  const [settingDefault, setSettingDefault] = React.useState(false);
  const { requireSensitiveAction } = useSensitiveAction();

  const defaultScopes = React.useMemo(() => {
    const intersecting = defaultAppToInstallScopes.filter((scope) =>
      app.scope.includes(scope),
    );

    return filterInstallDefaultScopesForUser(
      intersecting,
      session?.user as SessionUser | undefined,
    );
  }, [app.scope, session?.user]);

  const finishInstallNavigation = React.useCallback(() => {
    // Full reload so dashboard layout rebuilds sidebar menu items for the new app.
    // Soft router.refresh() is not enough after the install / default-targets dialog.
    const href =
      app.type === "complex" && app.settingsHref
        ? `/dashboard/${app.settingsHref}`
        : window.location.pathname + window.location.search;

    window.location.assign(href);
  }, [(app as ComplexApp).settingsHref, app.type]);

  const installComplex = async () => {
    if (installBlocked) return;
    if (app.type !== "complex" && app.type !== "system") return;

    const installFn = async () => {
      const appId = await installComplexApp(appName);
      if (app.type === "system") {
        await setAppStatus(appId, {
          status: "connected",
          statusText: "apps.common.statusText.installed" satisfies BaseAllKeys,
        });
      }

      if (defaultScopes.length) {
        setPendingDefaultPrompt({ appId, scopes: defaultScopes });
        setSelectedScopes(defaultScopes);
      } else {
        finishInstallNavigation();
      }
    };

    try {
      await toastPromise(installFn(), {
        success: t("common.statusText.connected"),
        error: t("common.statusText.error"),
      });
    } catch (error: any) {
      console.error(`Failed to set up app: ${error}`);
    }
  };

  const onSetDefault = async () => {
    if (!pendingDefaultPrompt) return;

    const prompt = pendingDefaultPrompt;

    try {
      setSettingDefault(true);
      const result = await setDefaultAppByScope(prompt.appId, selectedScopes);

      if (!result.success) {
        if (result.code === "needs_reauth") {
          requireSensitiveAction(
            {
              level: result.level,
              action: result.action,
              resourceId: result.resourceId || prompt.appId,
            },
            () => void onSetDefault(),
          );

          return;
        }

        toast.error(t("common.installTargetsPrompt.toasts.setError"));
        return;
      }

      toast.success(t("common.installTargetsPrompt.toasts.setSuccess"));
      setPendingDefaultPrompt(null);
      finishInstallNavigation();
    } catch (error) {
      console.error(error);
      toast.error(t("common.installTargetsPrompt.toasts.setError"));
    } finally {
      setSettingDefault(false);
    }
  };

  return (
    <>
      <Button
        variant="default"
        size={size}
        className={className}
        disabled={installBlocked || (app.dontAllowMultiple && installed > 0)}
        onClick={installComplex}
      >
        {app.dontAllowMultiple && installed > 0
          ? t("common.alreadyInstalled")
          : t("common.addApp")}
      </Button>
      <AlertDialog
        open={!!pendingDefaultPrompt}
        onOpenChange={(open) => {
          if (!open && !settingDefault) {
            setPendingDefaultPrompt(null);
            finishInstallNavigation();
          }
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              {t("common.installTargetsPrompt.title")}
            </AlertDialogTitle>
            <AlertDialogDescription>
              {t("common.installTargetsPrompt.description")}
            </AlertDialogDescription>
            <div className="flex flex-col gap-2 pt-2">
              {pendingDefaultPrompt?.scopes.map((scope) => (
                <Label
                  key={scope}
                  className="flex items-center gap-2 text-base"
                >
                  <Checkbox
                    checked={selectedScopes.includes(scope)}
                    onCheckedChange={(checked) => {
                      setSelectedScopes((prev) =>
                        checked
                          ? [...prev, scope]
                          : prev.filter((s) => s !== scope),
                      );
                    }}
                  />
                  <span>
                    {t(`common.installTargetsPrompt.targets.${scope}`)}
                  </span>
                </Label>
              ))}
            </div>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel
              disabled={settingDefault}
              onClick={() => {
                setPendingDefaultPrompt(null);
                finishInstallNavigation();
              }}
            >
              {t("common.installTargetsPrompt.actions.skip")}
            </AlertDialogCancel>
            <Button
              disabled={
                settingDefault ||
                !pendingDefaultPrompt ||
                !selectedScopes.length
              }
              onClick={onSetDefault}
            >
              {settingDefault && <Spinner />}
              {t("common.installTargetsPrompt.actions.apply")}
            </Button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
};
