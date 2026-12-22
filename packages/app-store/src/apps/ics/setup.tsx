"use client";

import { useI18n } from "@hacado/i18n/client";
import { AppSetupProps } from "@hacado/types/apps";
import {
  ConnectedAppNameAndLogo,
  ConnectedAppStatusMessage,
} from "@hacado/ui-admin/connected-app-properties";
import { Button } from "@hacado/ui/button";
import {
  Form,
  FormControl,
  FormDescription,
  FormField,
  FormItem,
  FormLabelWithRequiredIndicator,
  FormMessage,
} from "@hacado/ui/form";
import { Input } from "@hacado/ui/input";
import { Spinner } from "@hacado/ui/spinner";
import React from "react";
import { useConnectedAppSetup } from "../../hooks/use-connected-app-setup";
import { IcsApp } from "./app";
import { IcsLinkCalendarSource, icsLinkCalendarSourceSchema } from "./models";
import {
  IcsAdminKeys,
  IcsAdminNamespace,
  icsAdminNamespace,
} from "./translations/types";

export const IcsAppSetup: React.FC<AppSetupProps> = ({
  onSuccess,
  onError,
  appId: existingAppId,
}) => {
  const t = useI18n<IcsAdminNamespace, IcsAdminKeys>(icsAdminNamespace);
  const { appStatus, form, isLoading, isValid, onSubmit } =
    useConnectedAppSetup<IcsLinkCalendarSource>({
      appId: existingAppId,
      appName: IcsApp.name,
      processDataForSubmit: (data) => ({
        route: "configuration",
        method: "PUT",
        data,
      }),
      schema: icsLinkCalendarSourceSchema,
      onSuccess,
      onError,
    });

  return (
    <>
      <Form {...form}>
        <form onSubmit={form.handleSubmit(onSubmit)} className="w-full">
          <div className="flex flex-col items-center gap-2">
            <FormField
              control={form.control}
              name="link"
              render={({ field }) => (
                <FormItem className="w-full">
                  <FormLabelWithRequiredIndicator required>
                    {t("form.link.label")}
                  </FormLabelWithRequiredIndicator>
                  <FormControl>
                    <Input
                      placeholder={t("form.link.placeholder")}
                      {...field}
                    />
                  </FormControl>
                  <FormDescription>{t("form.link.tooltip")}</FormDescription>
                  <FormMessage />
                </FormItem>
              )}
            />
            <Button
              disabled={isLoading || !isValid}
              type="submit"
              variant="default"
              className="inline-flex gap-2 items-center w-full"
            >
              {isLoading && <Spinner />}
              <span>{t("form.connect")}</span>
              <ConnectedAppNameAndLogo appName={IcsApp.name} />
            </Button>
          </div>
        </form>
      </Form>
      {appStatus && (
        <ConnectedAppStatusMessage
          status={appStatus.status}
          statusText={appStatus.statusText}
        />
      )}
    </>
  );
};
