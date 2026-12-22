"use client";

import { appsApi } from "@hacado/api-sdk/admin/apps";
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
  FormLabel,
  FormLabelWithRequiredIndicator,
  FormMessage,
} from "@hacado/ui/form";
import { Input } from "@hacado/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@hacado/ui/select";
import { toast } from "@hacado/ui/sonner";
import { Spinner } from "@hacado/ui/spinner";
import React from "react";
import { useConnectedAppSetup } from "../../hooks/use-connected-app-setup";
import { CaldavApp } from "./app";
import { CALDAV_APP_NAME } from "./const";
import { CaldavCalendarSource, caldavCalendarSourceSchema } from "./models";
import {
  CaldavAdminKeys,
  caldavAdminNamespace,
  CaldavAdminNamespace,
} from "./translations/types";

export const CaldavAppSetup: React.FC<AppSetupProps> = ({
  onSuccess,
  onError,
  appId: existingAppId,
}) => {
  const { appStatus, form, isLoading, setIsLoading, isValid, onSubmit } =
    useConnectedAppSetup<CaldavCalendarSource>({
      appId: existingAppId,
      appName: CaldavApp.name,
      schema: caldavCalendarSourceSchema,
      onSuccess,
      onError,
      processDataForSubmit: (data) => ({
        route: "configuration",
        method: "PUT",
        data,
      }),
    });

  const t = useI18n<CaldavAdminNamespace, CaldavAdminKeys>(
    caldavAdminNamespace,
  );

  const [calendars, setCalendars] = React.useState<string[]>([]);

  const calendarName = form.getValues("calendarName");
  React.useEffect(() => {
    if (!calendarName) return;

    setCalendars(Array.from(new Set(calendars || []).add(calendarName)));
    form.setValue("calendarName", calendarName);
  }, [calendarName]);

  const [fetchingCalendars, setFetchingCalendars] = React.useState(false);
  const fetchCalendars = async () => {
    setFetchingCalendars(true);
    try {
      const result = existingAppId
        ? await appsApi.callAdminApp<string[]>(existingAppId, "calendars", {
            method: "POST",
            data: form.getValues(),
          })
        : await appsApi.callStaticAdminApp<string[]>(
            CALDAV_APP_NAME,
            "calendars",
            {
              method: "POST",
              data: form.getValues(),
            },
          );

      setCalendars(result);
    } catch (error: any) {
      toast.error(
        t("toast.failedToFetchCalendars", {
          serverUrl: form.getValues("serverUrl"),
        }),
      );

      console.error(error);
    } finally {
      setFetchingCalendars(false);
    }
  };

  return (
    <>
      <Form {...form}>
        <form onSubmit={form.handleSubmit(onSubmit)} className="w-full">
          <div className="flex flex-col items-center gap-2">
            <FormField
              control={form.control}
              name="serverUrl"
              render={({ field }) => (
                <FormItem className="w-full">
                  <FormLabelWithRequiredIndicator required>
                    {t("form.serverUrl.label")}
                  </FormLabelWithRequiredIndicator>
                  <FormControl>
                    <Input placeholder="https://" {...field} />
                  </FormControl>
                  <FormDescription>
                    {t("form.serverUrl.tooltip")}
                  </FormDescription>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="username"
              render={({ field }) => (
                <FormItem className="w-full">
                  <FormLabel>{t("form.username.label")}</FormLabel>
                  <FormControl>
                    <Input placeholder="username" {...field} />
                  </FormControl>
                  <FormDescription>
                    {t("form.username.tooltip")}
                  </FormDescription>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="password"
              render={({ field }) => (
                <FormItem className="w-full">
                  <FormLabel>{t("form.password.label")}</FormLabel>
                  <FormControl>
                    <Input
                      type="password"
                      placeholder="********"
                      autoComplete="new-password"
                      {...field}
                    />
                  </FormControl>
                  <FormDescription>
                    {t("form.password.tooltip")}
                  </FormDescription>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="calendarName"
              render={({ field }) => (
                <FormItem className="w-full">
                  <FormLabelWithRequiredIndicator required>
                    {t("form.calendar.label")}
                  </FormLabelWithRequiredIndicator>
                  <div className="flex flex-row gap-2 items-center">
                    <FormControl className="flex-grow">
                      <Select
                        value={field.value}
                        onValueChange={(value) => {
                          field.onChange(value);
                          field.onBlur();
                        }}
                      >
                        <SelectTrigger className="w-full" disabled={isLoading}>
                          <SelectValue
                            placeholder={t("form.calendar.placeholder")}
                          />
                        </SelectTrigger>
                        <SelectContent side="bottom">
                          {calendars.map((calendar) => (
                            <SelectItem key={calendar} value={calendar}>
                              {calendar}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </FormControl>
                    <Button
                      disabled={isLoading}
                      type="button"
                      variant="primary"
                      className="inline-flex gap-2 items-center"
                      onClick={fetchCalendars}
                    >
                      {fetchingCalendars && <Spinner />}
                      <span>{t("form.fetch")}</span>
                    </Button>
                  </div>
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
              <span className="inline-flex gap-2 items-center">
                {t.rich("form.connect", {
                  app: () => (
                    <ConnectedAppNameAndLogo appName={CaldavApp.name} />
                  ),
                })}
              </span>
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
