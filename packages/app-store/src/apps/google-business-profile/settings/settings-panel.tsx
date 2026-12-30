"use client";

import { appsApi } from "@hacado/api-sdk/admin/apps";
import { useI18n } from "@hacado/i18n/client";
import { SaveButton } from "@hacado/ui-admin/save-button";
import { SwitchCardFormItem } from "@hacado/ui-admin/switch-card-form-item";
import { Form, FormField } from "@hacado/ui/form";
import { toast, toastPromise } from "@hacado/ui/sonner";
import { Spinner } from "@hacado/ui/spinner";
import { zodResolver } from "@hookform/resolvers/zod";
import React from "react";
import { useForm } from "react-hook-form";
import * as z from "zod";
import {
  GoogleBusinessProfileAdminKeys,
  GoogleBusinessProfileAdminNamespace,
  googleBusinessProfileAdminNamespace,
} from "../translations/types";

const settingsFormSchema = z.object({
  autoPushHours: z.boolean(),
  autoPushUrls: z.boolean(),
  autoPushDescription: z.boolean(),
});

type SettingsFormValues = z.infer<typeof settingsFormSchema>;

const DEFAULT_SETTINGS: SettingsFormValues = {
  autoPushHours: true,
  autoPushUrls: true,
  autoPushDescription: false,
};

function toSettingsFormValues(settings?: Partial<SettingsFormValues> | null) {
  return {
    autoPushHours: settings?.autoPushHours ?? DEFAULT_SETTINGS.autoPushHours,
    autoPushUrls: settings?.autoPushUrls ?? DEFAULT_SETTINGS.autoPushUrls,
    autoPushDescription:
      settings?.autoPushDescription ?? DEFAULT_SETTINGS.autoPushDescription,
  };
}

export const GoogleBusinessProfileSettingsPanel: React.FC<{
  appId: string;
}> = ({ appId }) => {
  const t = useI18n<
    GoogleBusinessProfileAdminNamespace,
    GoogleBusinessProfileAdminKeys
  >(googleBusinessProfileAdminNamespace);

  const form = useForm<SettingsFormValues>({
    resolver: zodResolver(settingsFormSchema),
    defaultValues: DEFAULT_SETTINGS,
  });

  const [isBusy, setIsBusy] = React.useState(true);
  const [isSaving, setIsSaving] = React.useState(false);

  React.useEffect(() => {
    const load = async () => {
      setIsBusy(true);
      try {
        const settings = await appsApi.callAdminApp<SettingsFormValues>(
          appId,
          "settings",
          { method: "GET", cache: "default" },
        );

        form.reset(toSettingsFormValues(settings));
      } catch (error) {
        console.error(error);
        toast.error(t("toast.request_error"));
      } finally {
        setIsBusy(false);
      }
    };

    void load();
  }, [appId, form]);

  const onSubmit = async (values: SettingsFormValues) => {
    setIsSaving(true);
    try {
      await toastPromise(
        appsApi.callAdminApp(appId, "settings", {
          method: "PUT",
          data: values,
        }),
        {
          success: t("toast.changes_saved"),
          error: t("toast.request_error"),
        },
      );

      form.reset(values);
    } finally {
      setIsSaving(false);
    }
  };

  if (isBusy) {
    return (
      <div className="flex justify-center py-8">
        <Spinner />
      </div>
    );
  }

  return (
    <Form {...form}>
      <form
        onSubmit={form.handleSubmit(onSubmit)}
        className="flex flex-col gap-4"
      >
        <p className="text-xs text-muted-foreground">
          {t("form.primaryFieldsDisclaimer")}
        </p>
        <FormField
          control={form.control}
          name="autoPushHours"
          render={({ field }) => (
            <SwitchCardFormItem
              label={t("form.autoPushHours")}
              description={t("form.autoPushHoursHint")}
              checked={field.value}
              onCheckedChange={field.onChange}
              disabled={isSaving}
            />
          )}
        />
        <FormField
          control={form.control}
          name="autoPushUrls"
          render={({ field }) => (
            <SwitchCardFormItem
              label={t("form.autoPushUrls")}
              checked={field.value}
              onCheckedChange={field.onChange}
              disabled={isSaving}
            />
          )}
        />
        <FormField
          control={form.control}
          name="autoPushDescription"
          render={({ field }) => (
            <SwitchCardFormItem
              label={t("form.autoPushDescription")}
              checked={field.value}
              onCheckedChange={field.onChange}
              disabled={isSaving}
            />
          )}
        />
        <SaveButton
          form={form}
          isLoading={isSaving}
          onDiscard={() => form.reset()}
        />
      </form>
    </Form>
  );
};
