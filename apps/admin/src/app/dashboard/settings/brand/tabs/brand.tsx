"use client";

import { LanguageOptions } from "@/constants/texts";
import { appsApi } from "@hacado/api-sdk/admin/apps";
import { organizationApi } from "@hacado/api-sdk/admin/organization";
import { AdminApiError } from "@hacado/api-sdk/admin/utils";
import { languages, useI18n } from "@hacado/i18n/client";
import type {
  CriticalAction,
  SensitiveLevel,
} from "@hacado/types/auth/sensitive-action";
import { zNonEmptyString } from "@hacado/types/utils";
import { useSensitiveAction } from "@hacado/ui-admin-kit/payments";
import { AssetSelectorInput } from "@hacado/ui-admin/asset-selector-input";
import { Button } from "@hacado/ui/button";
import {
  Card,
  CardContent,
  CardHeader,
  cardSectionTitleClassName,
  CardTitle,
} from "@hacado/ui/card";
import { Combobox } from "@hacado/ui/combobox";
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
import { useClipboard } from "@hacado/ui/hooks";
import { Input } from "@hacado/ui/input";
import {
  ResponsiveDialog as Dialog,
  ResponsiveDialogClose as DialogClose,
  ResponsiveDialogContent as DialogContent,
  ResponsiveDialogDescription as DialogDescription,
  ResponsiveDialogFooter as DialogFooter,
  ResponsiveDialogHeader as DialogHeader,
  ResponsiveDialogTitle as DialogTitle,
  ResponsiveDialogTrigger as DialogTrigger,
} from "@hacado/ui/responsive-dialog";
import { toast } from "@hacado/ui/sonner";
import { Spinner } from "@hacado/ui/spinner";
import { TagInput } from "@hacado/ui/tag-input";
import { Textarea } from "@hacado/ui/textarea";
import { zodResolver } from "@hookform/resolvers/zod";
import { Copy, Plug, Unplug } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import React, { useState } from "react";
import { useForm, UseFormReturn } from "react-hook-form";
import { z } from "zod";
import { SiteSettingsFormValues } from "../site-settings-schema";

const DnsCopyableValue: React.FC<{
  value: string;
  onCopy: (value: string) => void;
  ariaLabel: string;
}> = ({ value, onCopy, ariaLabel }) => (
  <span className="inline-flex items-center gap-0.5 align-middle mx-0.5 rounded border bg-background px-1.5 py-0.5 font-mono text-sm text-foreground">
    <span className="select-all">{value}</span>
    <Button
      type="button"
      variant="ghost"
      size="icon"
      className="h-5 w-5 shrink-0"
      onClick={() => onCopy(value)}
      aria-label={ariaLabel}
    >
      <Copy className="h-3 w-3" />
    </Button>
  </span>
);

const customDomainSchema = z.object({
  domain: z
    .string()
    .trim()
    .toLowerCase()
    .regex(
      /^(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z0-9][a-z0-9-]{0,61}[a-z0-9]$/,
      {
        message: "configuration.brand.domain.invalid",
      },
    )
    .or(z.literal("")),
});

export const BrandTab: React.FC<{
  form: UseFormReturn<SiteSettingsFormValues>;
  loading: boolean;
  customDomain?: string;
  organizationSlug: string;
  websiteUrl: string;
  baseHost: string;
  baseUrl: string;
  customDomainARecordIp?: string;
  canConnectCustomDomain?: boolean;
}> = ({
  form,
  loading,
  customDomain,
  organizationSlug,
  websiteUrl,
  baseHost,
  baseUrl,
  customDomainARecordIp,
  canConnectCustomDomain = true,
}) => {
  const t = useI18n("admin");
  const { copyToClipboard } = useClipboard();
  const router = useRouter();
  const { requireSensitiveAction } = useSensitiveAction();

  const logo = form.watch("brand.logo");
  const title = form.watch("brand.title");
  const [open, setOpen] = useState(false);
  const [savingDomain, setSavingDomain] = useState(false);
  const [disconnecting, setDisconnecting] = useState(false);
  const domainForm = useForm<z.infer<typeof customDomainSchema>>({
    resolver: zodResolver(customDomainSchema),
    defaultValues: {
      domain: customDomain ?? "",
    },
  });

  const watchedDomain = domainForm.watch("domain");

  React.useEffect(() => {
    domainForm.reset({ domain: customDomain ?? "" });
  }, [customDomain, domainForm, open]);

  const getTags = (value: string) => {
    let tags = value.split(/,\s?/g);
    if (tags.length === 1 && !tags[0]) tags = [];
    return tags;
  };

  const onSubmitDomain = async (data: z.infer<typeof customDomainSchema>) => {
    try {
      setSavingDomain(true);
      domainForm.clearErrors("domain");
      await organizationApi.setCustomDomain({
        domain: data.domain,
      });

      toast.success(t("settings.brand.form.toasts.changesSaved"));
      setOpen(false);
      router.refresh();
    } catch (error) {
      if (error instanceof appsApi.NeedsReauthError) {
        requireSensitiveAction(
          {
            level: (error.level as SensitiveLevel) || "critical",
            action: (error.action as CriticalAction) || "domain-change",
            resourceId: error.resourceId || data.domain,
          },
          () => void onSubmitDomain(data),
        );

        return;
      }

      if (error instanceof AdminApiError) {
        try {
          const body = (await error.response.clone().json()) as {
            code?: string;
          };

          if (body.code === "dns_not_configured") {
            domainForm.setError("domain", {
              type: "manual",
              message: "configuration.brand.domain.dnsNotConfigured",
            });

            return;
          }
        } catch {
          // fall through to generic error toast
        }
      }

      toast.error(t("settings.brand.form.toasts.requestError"));
    } finally {
      setSavingDomain(false);
    }
  };

  const onCopyWebsiteUrl = async () => {
    const ok = await copyToClipboard(websiteUrl);
    if (ok) {
      toast.success(t("settings.brand.form.hacadoAddress.websiteUrlCopied"));
    } else {
      toast.error(t("settings.brand.form.hacadoAddress.websiteUrlCopyFailed"));
    }
  };

  const onCopyDnsValue = async (value: string) => {
    const ok = await copyToClipboard(value);
    if (ok) {
      toast.success(t("settings.brand.form.hacadoAddress.dnsValueCopied"));
    } else {
      toast.error(t("settings.brand.form.hacadoAddress.dnsValueCopyFailed"));
    }
  };

  const dnsCopyableValue = (value: string) => () => (
    <DnsCopyableValue
      value={value}
      onCopy={onCopyDnsValue}
      ariaLabel={t("settings.brand.form.hacadoAddress.copyDnsValueAriaLabel", {
        value,
      })}
    />
  );

  const onDisconnectDomain = async () => {
    try {
      setDisconnecting(true);
      await organizationApi.deleteCustomDomain();
      toast.success(t("settings.brand.form.toasts.changesSaved"));
      router.refresh();
    } catch (error) {
      if (error instanceof appsApi.NeedsReauthError) {
        requireSensitiveAction(
          {
            level: (error.level as SensitiveLevel) || "critical",
            action: (error.action as CriticalAction) || "domain-change",
            resourceId: error.resourceId,
          },
          () => void onDisconnectDomain(),
        );

        return;
      }

      toast.error(t("settings.brand.form.toasts.requestError"));
    } finally {
      setDisconnecting(false);
    }
  };

  return (
    <div className="scroll-mt-24">
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <Card className="lg:col-span-4">
          <CardHeader className="border-b">
            <CardTitle variant="section">
              {t("settings.brand.form.visualSectionTitle")}
            </CardTitle>
          </CardHeader>
          <CardContent className="pt-6">
            <div className="flex flex-col gap-6">
              <div className="flex flex-col gap-4 items-center">
                {logo ? (
                  <img
                    src={logo}
                    alt=""
                    className="h-20 w-20 rounded-lg object-contain border bg-muted/40"
                  />
                ) : (
                  <div className="h-20 w-20 rounded-lg object-contain border bg-muted/40 flex items-center justify-center">
                    <span className={cardSectionTitleClassName}>
                      {t("settings.brand.form.noLogo")}
                    </span>
                  </div>
                )}
                <p className="text-center text-lg font-semibold">{title}</p>
              </div>
              <FormField
                control={form.control}
                name="brand.logo"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>{t("settings.brand.form.logo")}</FormLabel>
                    <FormControl>
                      <AssetSelectorInput
                        value={field.value}
                        onChange={field.onChange}
                        onBlur={field.onBlur}
                        disabled={loading}
                        placeholder={t("settings.brand.form.logoPlaceholder")}
                        accept="image/*"
                      />
                    </FormControl>
                    <FormDescription>
                      {t("settings.brand.form.logoTooltip")}
                    </FormDescription>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>
          </CardContent>
        </Card>

        <Card className="lg:col-span-8">
          <CardHeader className="border-b">
            <CardTitle variant="section">
              {t("settings.brand.form.websiteSectionTitle")}
            </CardTitle>
          </CardHeader>
          <CardContent className="pt-6">
            <div className="grid grid-cols-1 gap-4">
              <FormField
                control={form.control}
                name="brand.title"
                render={({ field }) => (
                  <FormItem>
                    <FormLabelWithRequiredIndicator required>
                      {t("settings.brand.form.title")}
                    </FormLabelWithRequiredIndicator>
                    <FormControl>
                      <Input
                        disabled={loading}
                        placeholder={t("settings.brand.form.titlePlaceholder")}
                        {...field}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="brand.language"
                render={({ field }) => (
                  <FormItem>
                    <FormLabelWithRequiredIndicator required>
                      {t("settings.brand.form.language")}
                    </FormLabelWithRequiredIndicator>
                    <FormControl>
                      <Combobox
                        values={languages.map((language) => ({
                          label: LanguageOptions[language],
                          value: language,
                        }))}
                        className="w-full"
                        value={field.value}
                        onItemSelect={(val) => {
                          field.onChange(val);
                          field.onBlur();
                        }}
                        disabled={loading}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="brand.favicon"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>{t("settings.brand.form.favicon")}</FormLabel>
                    <FormControl>
                      <AssetSelectorInput
                        value={field.value}
                        onChange={(next) => {
                          form.clearErrors("brand.favicon");
                          field.onChange(next);
                        }}
                        onBlur={field.onBlur}
                        disabled={loading}
                        placeholder={t(
                          "settings.brand.form.faviconPlaceholder",
                        )}
                        accept="image/png,image/jpeg,image/webp,image/gif,image/svg+xml"
                        imageConstraints={{ square: true, minSize: 512 }}
                        onConstraintError={(code) => {
                          const keyMap = {
                            not_square: "common.favicon.notSquare",
                            too_small: "common.favicon.tooSmall",
                            unsupported_type: "common.favicon.unsupportedType",
                            unreadable: "common.favicon.unreadable",
                          } as const;

                          form.setError("brand.favicon", {
                            type: "manual",
                            message: keyMap[code],
                          });
                        }}
                      />
                    </FormControl>
                    <FormDescription>
                      {t("settings.brand.form.faviconTooltip")}
                    </FormDescription>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>
          </CardContent>
        </Card>
      </div>

      <Card className="mt-4">
        <CardHeader className="border-b">
          <CardTitle variant="section">
            {t("settings.brand.form.seoSectionTitle")}
          </CardTitle>
        </CardHeader>
        <CardContent className="pt-6">
          <div className="grid grid-cols-1 gap-4">
            <FormField
              control={form.control}
              name="brand.description"
              render={({ field }) => (
                <FormItem>
                  <FormLabelWithRequiredIndicator required>
                    {t("settings.brand.form.description")}
                  </FormLabelWithRequiredIndicator>
                  <FormControl>
                    <Textarea
                      autoResize
                      disabled={loading}
                      placeholder={t(
                        "settings.brand.form.descriptionPlaceholder",
                      )}
                      {...field}
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="brand.keywords"
              render={({ field }) => (
                <FormItem>
                  <FormLabelWithRequiredIndicator required>
                    {t("settings.brand.form.keywords")}
                  </FormLabelWithRequiredIndicator>
                  <FormControl>
                    <TagInput
                      {...field}
                      value={getTags(field.value)}
                      onChange={(value) =>
                        form.setValue("brand.keywords", value.join(", "))
                      }
                      tagValidator={zNonEmptyString(
                        t("settings.brand.form.keywordValidation"),
                        2,
                      )}
                    />
                  </FormControl>
                  <FormDescription>
                    {t("settings.brand.form.keywordsTooltip")}
                  </FormDescription>
                  <FormMessage />
                </FormItem>
              )}
            />
          </div>
        </CardContent>
      </Card>

      <Card className="mt-4">
        <CardHeader className="border-b">
          <CardTitle variant="section">
            {t("settings.brand.form.hacadoAddress.sectionTitle")}
          </CardTitle>
        </CardHeader>
        <CardContent className="pt-6 flex flex-col gap-4">
          <div className="flex flex-col gap-2 md:flex-row md:items-center md:justify-between">
            <div className="flex flex-col gap-1 min-w-0 flex-1">
              <span className="text-sm text-muted-foreground uppercase tracking-wide">
                {t("settings.brand.form.hacadoAddress.websiteUrlLabel")}
              </span>
              <div className="flex items-center gap-1 min-w-0">
                <span className="text-base truncate">{websiteUrl}</span>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  className="shrink-0"
                  onClick={onCopyWebsiteUrl}
                  aria-label={t(
                    "settings.brand.form.hacadoAddress.copyWebsiteUrlAriaLabel",
                  )}
                >
                  <Copy />
                </Button>
              </div>
            </div>
            {customDomain ? (
              <Button
                type="button"
                variant="destructive"
                onClick={onDisconnectDomain}
                disabled={disconnecting}
              >
                {disconnecting ? <Spinner /> : <Unplug />}{" "}
                {t("settings.brand.form.hacadoAddress.disconnectCustomDomain")}
              </Button>
            ) : canConnectCustomDomain ? (
              <Dialog open={open} onOpenChange={setOpen}>
                <DialogTrigger asChild>
                  <Button type="button" variant="outline">
                    <Plug />{" "}
                    {t("settings.brand.form.hacadoAddress.connectCustomDomain")}
                  </Button>
                </DialogTrigger>
                <DialogContent>
                  <DialogHeader>
                    <DialogTitle>
                      {t(
                        "settings.brand.form.hacadoAddress.connectDialogTitle",
                      )}
                    </DialogTitle>
                    <DialogDescription>
                      {t(
                        "settings.brand.form.hacadoAddress.connectDialogDescription",
                      )}
                    </DialogDescription>
                  </DialogHeader>
                  <div className="space-y-2 rounded-md border bg-muted/40 px-3 py-3 text-base text-muted-foreground">
                    <p className="font-medium text-foreground">
                      {t(
                        "settings.brand.form.hacadoAddress.connectDialogDnsTitle",
                      )}
                    </p>
                    {customDomainARecordIp ? (
                      <p>
                        {t.rich(
                          "settings.brand.form.hacadoAddress.connectDialogDnsARecord",
                          {
                            value: dnsCopyableValue(customDomainARecordIp),
                          },
                        )}
                      </p>
                    ) : null}
                    <p>
                      {t.rich(
                        "settings.brand.form.hacadoAddress.connectDialogDnsCname",
                        {
                          value: dnsCopyableValue(baseHost),
                        },
                      )}
                    </p>
                    <p>
                      {t.rich(
                        "settings.brand.form.hacadoAddress.connectDialogDnsAlias",
                        {
                          value: dnsCopyableValue(baseHost),
                        },
                      )}
                    </p>
                  </div>
                  <Form {...domainForm}>
                    <form
                      onSubmit={domainForm.handleSubmit(onSubmitDomain)}
                      className="space-y-6"
                    >
                      <FormField
                        control={domainForm.control}
                        name="domain"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>
                              {t(
                                "settings.brand.form.hacadoAddress.domainLabel",
                              )}
                            </FormLabel>
                            <FormControl>
                              <Input
                                {...field}
                                placeholder={t(
                                  "settings.brand.form.domainPlaceholder",
                                )}
                                disabled={savingDomain}
                                onKeyDown={(e) => {
                                  if (e.key === "Enter") {
                                    domainForm.handleSubmit(onSubmitDomain)();
                                  }
                                }}
                              />
                            </FormControl>
                            <FormMessage />
                          </FormItem>
                        )}
                      />
                    </form>
                  </Form>
                  <DialogFooter>
                    <DialogClose asChild>
                      <Button variant="secondary" disabled={savingDomain}>
                        {t("common.buttons.close")}
                      </Button>
                    </DialogClose>
                    <Button
                      variant="primary"
                      onClick={domainForm.handleSubmit(onSubmitDomain)}
                      disabled={
                        savingDomain || watchedDomain === (customDomain ?? "")
                      }
                    >
                      {savingDomain ? <Spinner /> : <Plug />}{" "}
                      {savingDomain
                        ? t(
                            "settings.brand.form.hacadoAddress.connectButtonValidating",
                          )
                        : t("settings.brand.form.hacadoAddress.connectButton")}
                    </Button>
                  </DialogFooter>
                </DialogContent>
              </Dialog>
            ) : (
              <p className="text-base text-muted-foreground">
                {t(
                  "settings.brand.form.hacadoAddress.customDomainUpgradeRequired",
                )}{" "}
                <Link
                  href="/dashboard/settings/brand?activeTab=general"
                  className="underline font-medium"
                >
                  {t(
                    "settings.brand.form.hacadoAddress.customDomainUpgradeLink",
                  )}
                </Link>
              </p>
            )}
          </div>

          <div className="flex flex-col gap-2 md:flex-row md:items-center md:justify-between">
            <div className="flex flex-col">
              <span className="text-sm text-muted-foreground uppercase tracking-wide">
                {t("settings.brand.form.hacadoAddress.organizationSlugLabel")}
              </span>
              <span className="text-base">{organizationSlug}</span>
            </div>
            <Button type="button" variant="outline" disabled>
              {t("settings.brand.form.hacadoAddress.updateSlugComingSoon")}
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
};
