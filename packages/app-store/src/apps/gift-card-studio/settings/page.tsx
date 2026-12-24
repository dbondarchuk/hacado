"use client";

import { useI18n } from "@hacado/i18n/client";
import {
  CustomEmailTemplateSelect,
  EmailMessagePreview,
} from "@hacado/ui-admin/email-example";
import { SaveButton } from "@hacado/ui-admin/save-button";
import { SwitchCardFormItem } from "@hacado/ui-admin/switch-card-form-item";
import { Alert, AlertDescription } from "@hacado/ui/alert";
import { AutoSkeleton } from "@hacado/ui/auto-skeleton";
import { Card, CardContent, CardHeader, CardTitle } from "@hacado/ui/card";
import { useConfig, useCurrencySymbol } from "@hacado/ui/context";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabelWithRequiredIndicator,
  FormMessage,
} from "@hacado/ui/form";
import { Input } from "@hacado/ui/input";
import {
  InputGroup,
  InputGroupAddon,
  InputGroupAddonClasses,
  InputGroupInput,
  InputGroupInputClasses,
} from "@hacado/ui/input-group";
import { MonthsInput } from "@hacado/ui/months-input";
import { toastPromise } from "@hacado/ui/sonner";
import { zodResolver } from "@hookform/resolvers/zod";
import React, { useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import * as z from "zod";
import { getSettings, updateSettings } from "../actions";
import {
  GiftCardStudioSettings,
  giftCardStudioSettingsSchema,
} from "../models/settings";
import {
  GiftCardStudioAdminKeys,
  GiftCardStudioAdminNamespace,
  giftCardStudioAdminNamespace,
} from "../translations/types";

const settingsFormSchema = giftCardStudioSettingsSchema
  .safeExtend({
    expirationEnabled: z.boolean(),
    purchaserTemplateEnabled: z.boolean(),
    recipientTemplateEnabled: z.boolean(),
  })
  .superRefine((values, ctx) => {
    if (values.expirationEnabled && values.expirationMonths == null) {
      ctx.addIssue({
        code: "custom",
        path: ["expirationMonths"],
        message:
          "app_gift-card-studio_admin.validation.settings.expirationMonths.min",
      });
    }

    if (values.purchaserTemplateEnabled && !values.emailTemplateIdToPurchaser) {
      ctx.addIssue({
        code: "custom",
        path: ["emailTemplateIdToPurchaser"],
        message:
          "app_gift-card-studio_admin.validation.settings.emailTemplateIdToPurchaser.required",
      });
    }

    if (values.recipientTemplateEnabled && !values.emailTemplateIdToRecipient) {
      ctx.addIssue({
        code: "custom",
        path: ["emailTemplateIdToRecipient"],
        message:
          "app_gift-card-studio_admin.validation.settings.emailTemplateIdToRecipient.required",
      });
    }
  });

type SettingsFormValues = z.infer<typeof settingsFormSchema>;

export const GiftCardStudioSettingsPage: React.FC<{ appId: string }> = ({
  appId,
}) => {
  const t = useI18n<GiftCardStudioAdminNamespace, GiftCardStudioAdminKeys>(
    giftCardStudioAdminNamespace,
  );

  const currencySymbol = useCurrencySymbol();
  const { country } = useConfig();
  const [loading, setLoading] = useState(false);
  const [initialLoading, setInitialLoading] = useState(true);

  const form = useForm<SettingsFormValues>({
    resolver: zodResolver(settingsFormSchema) as any,
    defaultValues: {
      notifyOwnerOnPurchase: false,
      emailTemplateIdToPurchaser: undefined,
      emailTemplateIdToRecipient: undefined,
      minAmount: 5,
      maxAmount: 100,
      expirationMonths: undefined,
      expirationEnabled: false,
      purchaserTemplateEnabled: false,
      recipientTemplateEnabled: false,
    },
  });

  useEffect(() => {
    getSettings(appId)
      .then((s: GiftCardStudioSettings) => {
        form.reset({
          notifyOwnerOnPurchase: s.notifyOwnerOnPurchase ?? false,
          emailTemplateIdToPurchaser: s.emailTemplateIdToPurchaser ?? undefined,
          emailTemplateIdToRecipient: s.emailTemplateIdToRecipient ?? undefined,
          minAmount: s.minAmount ?? 5,
          maxAmount: s.maxAmount ?? 100,
          expirationMonths: s.expirationMonths ?? undefined,
          expirationEnabled: s.expirationMonths != null,
          purchaserTemplateEnabled: !!s.emailTemplateIdToPurchaser,
          recipientTemplateEnabled: !!s.emailTemplateIdToRecipient,
        });
      })
      .catch(() => {})
      .finally(() => setInitialLoading(false));
  }, [appId, form]);

  const onSubmit = async ({
    expirationEnabled,
    purchaserTemplateEnabled,
    recipientTemplateEnabled,
    ...values
  }: SettingsFormValues) => {
    try {
      setLoading(true);
      await toastPromise(
        updateSettings(appId, {
          ...values,
          emailTemplateIdToPurchaser: purchaserTemplateEnabled
            ? values.emailTemplateIdToPurchaser
            : null,
          emailTemplateIdToRecipient: recipientTemplateEnabled
            ? values.emailTemplateIdToRecipient
            : null,
          expirationMonths: expirationEnabled ? values.expirationMonths : null,
        }),
        {
          success: t("settings.toasts.saved"),
          error: t("settings.toasts.error"),
        },
      );
    } catch (error: any) {
      console.error(error);
    } finally {
      setLoading(false);
    }
  };

  return (
    <AutoSkeleton loading={initialLoading}>
      <Form {...form}>
        <form
          onSubmit={form.handleSubmit(onSubmit)}
          className="flex flex-col gap-6"
        >
          <div className="grid grid-cols-1 items-start gap-6 md:grid-cols-2">
            <div className="flex min-w-0 flex-col gap-6">
              <FormField
                control={form.control}
                name="notifyOwnerOnPurchase"
                render={({ field }) => (
                  <SwitchCardFormItem
                    label={t("settings.notifyOwnerOnPurchase.label")}
                    description={t(
                      "settings.notifyOwnerOnPurchase.description",
                    )}
                    checked={field.value}
                    onCheckedChange={field.onChange}
                    disabled={loading || initialLoading}
                  />
                )}
              />
              <FormField
                control={form.control}
                name="purchaserTemplateEnabled"
                render={({ field }) => (
                  <SwitchCardFormItem
                    label={t("settings.useCustomPurchaserTemplate")}
                    description={t("settings.emailTemplateToPurchaser")}
                    checked={field.value}
                    disabled={loading || initialLoading}
                    onCheckedChange={(enabled) => {
                      field.onChange(enabled);
                      if (!enabled) {
                        form.setValue("emailTemplateIdToPurchaser", undefined, {
                          shouldDirty: true,
                          shouldValidate: true,
                        });
                      }
                    }}
                  >
                    {field.value && (
                      <FormField
                        control={form.control}
                        name="emailTemplateIdToPurchaser"
                        render={({ field: templateField }) => (
                          <FormItem>
                            <CustomEmailTemplateSelect
                              allowClear={false}
                              showDescription={false}
                              disabled={loading || initialLoading}
                              value={templateField.value || undefined}
                              onChange={templateField.onChange}
                            />
                            <FormMessage />
                          </FormItem>
                        )}
                      />
                    )}
                    <EmailMessagePreview
                      templateId={
                        field.value
                          ? form.watch("emailTemplateIdToPurchaser")
                          : undefined
                      }
                      builtinId="gift-card-studio-customer-email"
                    />
                  </SwitchCardFormItem>
                )}
              />
              <FormField
                control={form.control}
                name="recipientTemplateEnabled"
                render={({ field }) => (
                  <SwitchCardFormItem
                    label={t("settings.useCustomRecipientTemplate")}
                    description={t("settings.emailTemplateToRecipient")}
                    checked={field.value}
                    disabled={loading || initialLoading}
                    onCheckedChange={(enabled) => {
                      field.onChange(enabled);
                      if (!enabled) {
                        form.setValue("emailTemplateIdToRecipient", undefined, {
                          shouldDirty: true,
                          shouldValidate: true,
                        });
                      }
                    }}
                  >
                    {field.value && (
                      <FormField
                        control={form.control}
                        name="emailTemplateIdToRecipient"
                        render={({ field: templateField }) => (
                          <FormItem>
                            <CustomEmailTemplateSelect
                              allowClear={false}
                              showDescription={false}
                              disabled={loading || initialLoading}
                              value={templateField.value || undefined}
                              onChange={templateField.onChange}
                            />
                            <FormMessage />
                          </FormItem>
                        )}
                      />
                    )}
                    <EmailMessagePreview
                      templateId={
                        field.value
                          ? form.watch("emailTemplateIdToRecipient")
                          : undefined
                      }
                      builtinId="gift-card-studio-recipient-email"
                    />
                  </SwitchCardFormItem>
                )}
              />
            </div>
            <div className="flex min-w-0 flex-col gap-6">
              <FormField
                control={form.control}
                name="expirationEnabled"
                render={({ field }) => (
                  <SwitchCardFormItem
                    label={t("settings.expirationMonths")}
                    description={t("settings.noExpiration")}
                    checked={field.value}
                    disabled={loading || initialLoading}
                    onCheckedChange={(enabled) => {
                      field.onChange(enabled);
                      form.setValue(
                        "expirationMonths",
                        enabled ? 60 : undefined,
                        {
                          shouldDirty: true,
                          shouldValidate: true,
                        },
                      );
                    }}
                  >
                    {(country === "US" || country === "CA") && (
                      <Alert variant="warning">
                        <AlertDescription>
                          {t(
                            country === "US"
                              ? "settings.warningUS"
                              : "settings.warningCA",
                          )}
                        </AlertDescription>
                      </Alert>
                    )}
                    {field.value && (
                      <FormField
                        control={form.control}
                        name="expirationMonths"
                        render={({ field: monthsField }) => (
                          <FormItem>
                            <FormControl>
                              <MonthsInput
                                value={monthsField.value}
                                disabled={loading || initialLoading}
                                onChange={(value) => {
                                  monthsField.onChange(value);
                                  form.trigger("expirationMonths");
                                }}
                              />
                            </FormControl>
                            <FormMessage />
                          </FormItem>
                        )}
                      />
                    )}
                  </SwitchCardFormItem>
                )}
              />
              <Card>
                <CardHeader className="border-b">
                  <CardTitle variant="section">
                    {t("settings.sections.amounts")}
                  </CardTitle>
                </CardHeader>
                <CardContent className="grid gap-4 pt-6 lg:grid-cols-2">
                  <FormField
                    control={form.control}
                    name="minAmount"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabelWithRequiredIndicator required>
                          {t("settings.minAmount")}
                        </FormLabelWithRequiredIndicator>
                        <FormControl>
                          <InputGroup>
                            <InputGroupAddon
                              className={InputGroupAddonClasses({
                                variant: "prefix",
                              })}
                            >
                              {currencySymbol}
                            </InputGroupAddon>
                            <InputGroupInput>
                              <Input
                                type="number"
                                step={0.01}
                                min={0}
                                {...field}
                                value={field.value ?? ""}
                                className={InputGroupInputClasses({
                                  variant: "prefix",
                                })}
                                onChange={(e) =>
                                  field.onChange(
                                    e.target.value === ""
                                      ? undefined
                                      : Number(e.target.value),
                                  )
                                }
                              />
                            </InputGroupInput>
                          </InputGroup>
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  <FormField
                    control={form.control}
                    name="maxAmount"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabelWithRequiredIndicator required>
                          {t("settings.maxAmount")}
                        </FormLabelWithRequiredIndicator>
                        <FormControl>
                          <InputGroup>
                            <InputGroupAddon
                              className={InputGroupAddonClasses({
                                variant: "prefix",
                              })}
                            >
                              {currencySymbol}
                            </InputGroupAddon>
                            <InputGroupInput>
                              <Input
                                type="number"
                                step={0.01}
                                min={0}
                                {...field}
                                value={field.value ?? ""}
                                className={InputGroupInputClasses({
                                  variant: "prefix",
                                })}
                                onChange={(e) =>
                                  field.onChange(
                                    e.target.value === ""
                                      ? undefined
                                      : Number(e.target.value),
                                  )
                                }
                              />
                            </InputGroupInput>
                          </InputGroup>
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                </CardContent>
              </Card>
            </div>
          </div>
          <SaveButton form={form} isLoading={loading || initialLoading} />
        </form>
      </Form>
    </AutoSkeleton>
  );
};
