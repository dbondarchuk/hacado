import { appsApi } from "@hacado/api-sdk/admin/apps";
import { useI18n } from "@hacado/i18n/client";
import { ConnectedAppStatusWithText } from "@hacado/types/apps";
import type {
  CriticalAction,
  SensitiveLevel,
} from "@hacado/types/auth/sensitive-action";
import { useSensitiveAction } from "@hacado/ui-admin-kit/payments";
import { toast } from "@hacado/ui/sonner";
import { zodResolver } from "@hookform/resolvers/zod";
import React from "react";
import { FieldValues, useForm } from "react-hook-form";
import { ZodType } from "zod";

export type UseConnectedAppSetupProps<T extends FieldValues> = {
  appId?: string;
  appName: string;
  schema: ZodType<T, T>;
  successText?: string;
  errorText?: string;
  onSuccess?: (appId: string) => void;
  onError?: (error: string) => void;
  processDataForSubmit: (data: T) => {
    route: string;
    data?: unknown;
    method?: "POST" | "PUT" | "PATCH";
  };
  initialData?: T;
};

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

export function useConnectedAppSetup<T extends FieldValues>({
  appId: existingAppId,
  appName,
  schema,
  successText,
  errorText,
  onSuccess,
  onError,
  processDataForSubmit,
  initialData,
}: UseConnectedAppSetupProps<T>) {
  const t = useI18n("apps");
  const { requireSensitiveAction } = useSensitiveAction();

  const [appId, setAppId] = React.useState<string>();
  const [isLoading, setIsLoading] = React.useState(false);
  const [isDataLoading, setIsDataLoading] = React.useState(true);
  const [appStatus, setAppStatus] =
    React.useState<ConnectedAppStatusWithText>();

  const [initialAppData, setInitialAppData] = React.useState<T>(
    initialData as any,
  );

  const form = useForm<T>({
    resolver: zodResolver(schema),
    mode: "all",
    reValidateMode: "onChange",
    defaultValues: {} as any,
  });

  React.useEffect(() => {
    if (!existingAppId) return;

    const getInitialData = async () => {
      setIsDataLoading(true);
      setIsLoading(true);

      const data = await appsApi.getAppData(existingAppId);
      setInitialAppData(data);

      form.reset(data);
      setIsDataLoading(false);
      setIsLoading(false);
    };

    setAppId(existingAppId);
    getInitialData();
  }, [existingAppId, form]);

  const onSubmit = async (data: T) => {
    try {
      setIsLoading(true);

      const _appId = appId || (await appsApi.addNewApp(appName));
      setAppId(_appId);

      const preparedRequest = processDataForSubmit(data);
      const status = (await appsApi.callAdminApp(
        _appId,
        preparedRequest.route,
        {
          method: preparedRequest.method,
          data: preparedRequest.data,
        },
      )) as ConnectedAppStatusWithText;

      setAppStatus(status);

      if (status.status === "failed") {
        throw new Error(
          typeof status.statusText === "string" ? status.statusText : "failed",
        );
      }

      if (status.status !== "connected") {
        throw new Error("Unknown status");
      }

      toast.success(t("common.connectedAppSetup.success.title"), {
        description:
          successText || t("common.connectedAppSetup.success.description"),
      });

      onSuccess?.(_appId);
    } catch (e: unknown) {
      if (isNeedsReauthError(e)) {
        requireSensitiveAction(
          {
            level: (e.level as SensitiveLevel) || "critical",
            action: (e.action as CriticalAction) || "app-url-change",
            resourceId: e.resourceId || appId || existingAppId,
          },
          () => void onSubmit(data),
        );

        return;
      }

      toast.error(t("common.connectedAppSetup.error.title"), {
        description:
          errorText || t("common.connectedAppSetup.error.description"),
      });

      onError?.(e instanceof Error ? e.message : String(e));
    } finally {
      setIsLoading(false);
    }
  };

  const { isValid } = form.formState;

  return {
    appId,
    isLoading,
    isDataLoading,
    setIsDataLoading,
    setIsLoading,
    form,
    isValid,
    appStatus,
    onSubmit,
  };
}
