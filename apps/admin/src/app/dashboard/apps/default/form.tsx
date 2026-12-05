"use client";

import { useI18n } from "@hacado/i18n/client";
import {
  DefaultAppsConfiguration,
  defaultAppsConfigurationSchema,
} from "@hacado/types/configuration/apps";
import { useSensitiveAction } from "@hacado/ui-admin-kit/payments";
import { AppSelector } from "@hacado/ui-admin/app-selector";
import { SaveButton } from "@hacado/ui-admin/save-button";
import {
  Form,
  FormControl,
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@hacado/ui/form";
import { toast } from "@hacado/ui/sonner";
import { zodResolver } from "@hookform/resolvers/zod";
import { useRouter } from "next/navigation";
import React from "react";
import { useForm } from "react-hook-form";
import { updateDefaultAppsConfiguration } from "./actions";

export const DefaultAppsConfigurationForm: React.FC<{
  values: DefaultAppsConfiguration;
}> = ({ values }) => {
  const t = useI18n("admin");
  const { requireSensitiveAction } = useSensitiveAction();

  const form = useForm<DefaultAppsConfiguration>({
    resolver: zodResolver(defaultAppsConfigurationSchema),
    mode: "all",
    values,
  });

  const [loading, setLoading] = React.useState(false);
  const router = useRouter();

  const onSubmit = async (data: DefaultAppsConfiguration) => {
    try {
      setLoading(true);
      const result = await updateDefaultAppsConfiguration(data);

      if (!result.success) {
        if (result.code === "needs_reauth") {
          requireSensitiveAction(
            {
              level: result.level,
              action: result.action,
              resourceId: result.resourceId,
            },
            () => void onSubmit(data),
          );

          return;
        }

        toast.error(t("apps.defaultAppsForm.toasts.requestError"));
        return;
      }

      toast.success(t("apps.defaultAppsForm.toasts.changesSaved"));
      router.refresh();
    } catch (error: unknown) {
      console.error(error);
      toast.error(t("apps.defaultAppsForm.toasts.requestError"));
    } finally {
      setLoading(false);
    }
  };

  return (
    <Form {...form}>
      <form
        onSubmit={form.handleSubmit(onSubmit)}
        className="w-full space-y-8 relative"
      >
        <div className="gap-2 flex flex-col md:grid md:grid-cols-2 md:gap-4">
          <FormField
            control={form.control}
            name="paymentAppId"
            render={({ field }) => (
              <FormItem>
                <FormLabel>{t("apps.defaultAppsForm.payment.label")}</FormLabel>
                <FormControl>
                  <AppSelector
                    onItemSelect={field.onChange}
                    scope="payment"
                    value={field.value}
                    disabled={loading}
                    className="w-full"
                    allowClear
                    placeholder={t("apps.defaultAppsForm.payment.placeholder")}
                  />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
          <FormField
            control={form.control}
            name="emailSenderAppId"
            render={({ field }) => (
              <FormItem>
                <FormLabel>
                  {t("apps.defaultAppsForm.emailSender.label")}
                </FormLabel>
                <FormControl>
                  <AppSelector
                    onItemSelect={field.onChange}
                    scope="mail-send"
                    value={field.value}
                    disabled={loading}
                    className="w-full"
                    allowClear
                    placeholder={t(
                      "apps.defaultAppsForm.emailSender.placeholder",
                    )}
                  />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
          <FormField
            control={form.control}
            name="textMessageSenderAppId"
            render={({ field }) => (
              <FormItem>
                <FormLabel>
                  {t("apps.defaultAppsForm.textMessageSender.label")}
                </FormLabel>
                <FormControl>
                  <AppSelector
                    onItemSelect={field.onChange}
                    scope="text-message-send"
                    value={field.value}
                    disabled={loading}
                    className="w-full"
                    allowClear
                    placeholder={t(
                      "apps.defaultAppsForm.textMessageSender.placeholder",
                    )}
                  />
                </FormControl>
                <FormDescription>
                  {t("apps.defaultAppsForm.textMessageSender.tooltip")}
                </FormDescription>
                <FormMessage />
              </FormItem>
            )}
          />
          <FormField
            control={form.control}
            name="textMessageResponderAppId"
            render={({ field }) => (
              <FormItem>
                <FormLabel>
                  {t("apps.defaultAppsForm.textMessageResponder.label")}
                </FormLabel>
                <FormControl>
                  <AppSelector
                    onItemSelect={field.onChange}
                    scope="text-message-respond"
                    value={field.value}
                    disabled={loading}
                    className="w-full"
                    allowClear
                  />
                </FormControl>
                <FormDescription>
                  {t("apps.defaultAppsForm.textMessageResponder.tooltip")}
                </FormDescription>
                <FormMessage />
              </FormItem>
            )}
          />
        </div>
        <SaveButton form={form} disabled={loading} />
      </form>
    </Form>
  );
};
