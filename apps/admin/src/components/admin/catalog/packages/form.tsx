"use client";

import {
  applyProposalFieldsToForm,
  useAvoFormSurface,
} from "@/components/admin/avo";
import type { AvoProposal } from "@hacado/ai-avo/contracts";
import { packagesApi } from "@hacado/api-sdk/admin/packages";
import { useI18n } from "@hacado/i18n/client";
import { MarkdownEditor } from "@hacado/rte-inline";
import {
  AppointmentPackage,
  AppointmentPackageUpdateModel,
  getAppointmentPackageSchemaWithUniqueCheck,
} from "@hacado/types/booking";
import { zObjectId } from "@hacado/types/utils";
import { NameIdentityBar } from "@hacado/ui-admin/name-identity-bar";
import { PageHeader } from "@hacado/ui-admin/page-header";
import { SaveButton } from "@hacado/ui-admin/save-button";
import { ServiceSelector } from "@hacado/ui-admin/service-selector";
import { Breadcrumbs } from "@hacado/ui/breadcrumbs";
import { Card, CardContent, CardHeader, CardTitle } from "@hacado/ui/card";
import { useCurrencySymbol } from "@hacado/ui/context";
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
import { useDebounceCacheFn } from "@hacado/ui/hooks";
import { Input } from "@hacado/ui/input";
import {
  InputGroup,
  InputGroupAddon,
  InputGroupAddonClasses,
  InputGroupInput,
  InputGroupInputClasses,
} from "@hacado/ui/input-group";
import { MonthsInput } from "@hacado/ui/months-input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@hacado/ui/select";
import { toastPromise } from "@hacado/ui/sonner";
import { zodResolver } from "@hookform/resolvers/zod";
import { useRouter } from "next/navigation";
import React, { useMemo } from "react";
import { Resolver, useForm } from "react-hook-form";
import * as z from "zod";
import { EligibleStaff } from "./eligible-staff";

export const PackageForm: React.FC<{
  initialData?: AppointmentPackage;
}> = ({ initialData }) => {
  const t = useI18n("admin");
  const router = useRouter();
  const currencySymbol = useCurrencySymbol();
  const [loading, setLoading] = React.useState(false);
  const cachedUniqueNameCheck = useDebounceCacheFn(
    packagesApi.checkPackageUniqueName,
    300,
  );

  const formSchema = getAppointmentPackageSchemaWithUniqueCheck(
    (name) => cachedUniqueNameCheck(name, initialData?._id),
    "package.name.unique",
  ).extend({
    eligibleStaff: z.array(
      z.object({
        memberId: zObjectId("validation.package.eligibleMemberIds.required"),
      }),
    ),
  });

  type PackageFormValues = z.infer<typeof formSchema>;

  const form = useForm<PackageFormValues>({
    resolver: zodResolver(formSchema) as Resolver<PackageFormValues>,
    mode: "all",
    reValidateMode: "onChange",
    defaultValues: initialData
      ? {
          name: initialData.name,
          description: initialData.description,
          price: initialData.price,
          items: initialData.items,
          validityMonths: initialData.validityMonths,
          maxPurchasesPerCustomer: initialData.maxPurchasesPerCustomer,
          eligibleStaff: (initialData.eligibleMemberIds ?? []).map(
            (memberId) => ({ memberId }),
          ),
          isAutoConfirm: initialData.isAutoConfirm ?? "inherit",
        }
      : {
          name: "",
          description: "",
          price: 0,
          items: [{ serviceId: "", credits: 10, creditsPerRedemption: 1 }],
          eligibleStaff: [],
          isAutoConfirm: "inherit",
        },
  });

  const packageId = initialData?._id;
  const [packageName, packageDescription, packagePrice, validityMonths] =
    form.watch(["name", "description", "price", "validityMonths"]);

  useAvoFormSurface(
    {
      surface: "catalog",
      entityType: "package",
      entityId: packageId ?? null,
      mode: packageId ? "edit" : "create",
      getSummary: () => ({
        name: packageName || undefined,
        title: packageName || undefined,
        description: packageDescription || undefined,
        price: packagePrice ?? undefined,
        validityMonths: validityMonths ?? undefined,
      }),
      fillForm: (proposal: AvoProposal) => {
        if (proposal.kind !== "catalog") return;

        const payload = proposal.payload;
        if (!payload || typeof payload !== "object") return;

        const record = payload as Record<string, unknown>;
        const entityType =
          typeof record.entityType === "string" ? record.entityType : undefined;

        if (entityType && entityType !== "package") return;

        applyProposalFieldsToForm(
          form.setValue as (
            name: string,
            value: unknown,
            options?: object,
          ) => void,
          record,
          ["name", "description", "price", "validityMonths"],
        );
      },
    },
    [packageId, packageName, packageDescription, packagePrice, validityMonths],
  );

  const toPayload = (
    data: PackageFormValues,
  ): AppointmentPackageUpdateModel => ({
    name: data.name,
    description: data.description,
    price: data.price,
    items: data.items,
    validityMonths: data.validityMonths,
    maxPurchasesPerCustomer: data.maxPurchasesPerCustomer,
    eligibleMemberIds: data.eligibleStaff
      .map((staff) => staff.memberId)
      .filter(Boolean),
    isPublic: true,
    isAutoConfirm: data.isAutoConfirm,
  });

  const onSubmit = async (data: PackageFormValues) => {
    try {
      setLoading(true);
      const payload = toPayload(data);
      const save = async () => {
        if (initialData) {
          await packagesApi.updatePackage(initialData._id, payload);
        } else {
          const created = await packagesApi.createPackage(payload);
          router.replace(`/dashboard/catalog/packages/${created._id}`);
        }

        router.refresh();
      };

      await toastPromise(save(), {
        success: t(
          initialData
            ? "catalog.packages.form.toasts.changesSaved"
            : "catalog.packages.form.toasts.created",
        ),
        error: t("catalog.packages.form.toasts.requestError"),
      });
    } finally {
      setLoading(false);
    }
  };

  const isNew = !initialData?._id;
  const breadcrumbItems = useMemo(
    () => [
      { title: t("navigation.dashboard"), link: "/dashboard" },
      { title: t("navigation.catalog"), link: "/dashboard/catalog" },
      {
        title: t("navigation.packages"),
        link: "/dashboard/catalog/packages",
      },
      {
        title: isNew
          ? t("catalog.packages.newTitle")
          : t("catalog.packages.editDescription"),
        link: isNew
          ? "/dashboard/catalog/packages/new"
          : `/dashboard/catalog/packages/${initialData?._id}`,
      },
    ],
    [initialData?._id, isNew, t],
  );

  return (
    <Form {...form}>
      <div className="flex flex-1 flex-col gap-4">
        <Breadcrumbs items={breadcrumbItems} />
        <PageHeader
          text={
            <div className="my-2 w-full min-w-0">
              <NameIdentityBar
                layout="inline"
                loading={loading}
                isNew={isNew}
                label={t("catalog.packages.form.name.label")}
                placeholder={t("catalog.packages.form.name.placeholder")}
                description={t("catalog.packages.form.name.tooltip")}
              />
            </div>
          }
        />
        <form
          onSubmit={form.handleSubmit(onSubmit)}
          className="w-full min-w-0 space-y-8"
        >
          <div className="flex min-w-0 flex-col gap-4">
            <Card>
              <CardHeader className="border-b">
                <CardTitle variant="section">
                  {t("catalog.packages.form.details")}
                </CardTitle>
              </CardHeader>
              <CardContent className="flex flex-col gap-4 pt-6">
                <FormField
                  control={form.control}
                  name="description"
                  render={({ field }) => (
                    <FormItem className="min-w-0">
                      <FormLabelWithRequiredIndicator required>
                        {t("catalog.packages.form.description.label")}
                      </FormLabelWithRequiredIndicator>
                      <FormControl>
                        <MarkdownEditor
                          fixedToolbar
                          aria-label={t(
                            "catalog.packages.form.description.label",
                          )}
                          className="w-full min-w-0 break-words whitespace-pre-wrap bg-background px-4 pt-4 pb-24"
                          disabled={loading}
                          value={field.value ?? ""}
                          onBlur={field.onBlur}
                          onChange={(v) => {
                            field.onChange(v);
                            field.onBlur();
                          }}
                        />
                      </FormControl>
                      <FormDescription>
                        {t("catalog.packages.form.description.tooltip")}
                      </FormDescription>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </CardContent>
            </Card>
            <Card>
              <CardHeader className="border-b">
                <CardTitle variant="section">
                  {t("catalog.packages.form.service")}
                </CardTitle>
              </CardHeader>
              <CardContent className="grid grid-cols-1 gap-4 pt-6 md:grid-cols-2">
                <FormField
                  control={form.control}
                  name="items.0.serviceId"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabelWithRequiredIndicator required>
                        {t("catalog.packages.form.option.label")}
                      </FormLabelWithRequiredIndicator>
                      <FormControl>
                        <ServiceSelector
                          disabled={loading}
                          value={field.value}
                          onItemSelect={field.onChange}
                        />
                      </FormControl>
                      <FormDescription>
                        {t("catalog.packages.form.option.tooltip")}
                      </FormDescription>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="items.0.credits"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabelWithRequiredIndicator required>
                        {t("catalog.packages.form.credits.label")}
                      </FormLabelWithRequiredIndicator>
                      <FormControl>
                        <InputGroup>
                          <InputGroupInput>
                            <Input
                              disabled={loading}
                              type="number"
                              min={1}
                              className={InputGroupInputClasses()}
                              {...field}
                            />
                          </InputGroupInput>
                          <InputGroupAddon className={InputGroupAddonClasses()}>
                            {t("catalog.packages.form.credits.suffix")}
                          </InputGroupAddon>
                        </InputGroup>
                      </FormControl>
                      <FormDescription>
                        {t("catalog.packages.form.credits.tooltip")}
                      </FormDescription>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </CardContent>
            </Card>
            <Card>
              <CardHeader className="border-b">
                <CardTitle variant="section">
                  {t("catalog.packages.form.priceAndLimits")}
                </CardTitle>
              </CardHeader>
              <CardContent className="grid grid-cols-1 gap-4 pt-6 md:grid-cols-2">
                <FormField
                  control={form.control}
                  name="price"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>
                        {t("catalog.packages.form.price.label")}
                      </FormLabel>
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
                              disabled={loading}
                              placeholder={t(
                                "catalog.packages.form.price.placeholder",
                              )}
                              type="number"
                              className={InputGroupInputClasses({
                                variant: "prefix",
                              })}
                              {...field}
                            />
                          </InputGroupInput>
                        </InputGroup>
                      </FormControl>
                      <FormDescription>
                        {t("catalog.packages.form.price.tooltip")}
                      </FormDescription>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="maxPurchasesPerCustomer"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>
                        {t(
                          "catalog.packages.form.maxPurchasesPerCustomer.label",
                        )}
                      </FormLabel>
                      <FormControl>
                        <InputGroup>
                          <InputGroupInput>
                            <Input
                              disabled={loading}
                              type="number"
                              min={1}
                              className={InputGroupInputClasses()}
                              value={field.value ?? ""}
                              onChange={(e) =>
                                field.onChange(
                                  e.target.value === ""
                                    ? undefined
                                    : e.target.valueAsNumber,
                                )
                              }
                            />
                          </InputGroupInput>
                          <InputGroupAddon className={InputGroupAddonClasses()}>
                            {t(
                              "catalog.packages.form.maxPurchasesPerCustomer.suffix",
                            )}
                          </InputGroupAddon>
                        </InputGroup>
                      </FormControl>
                      <FormDescription>
                        {t(
                          "catalog.packages.form.maxPurchasesPerCustomer.tooltip",
                        )}
                      </FormDescription>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="validityMonths"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>
                        {t("catalog.packages.form.validityMonths.label")}
                      </FormLabel>
                      <FormControl>
                        <MonthsInput
                          disabled={loading}
                          value={field.value}
                          onChange={(value) => {
                            field.onChange(value);
                            form.trigger("validityMonths");
                          }}
                        />
                      </FormControl>
                      <FormDescription>
                        {t("catalog.packages.form.validityMonths.tooltip")}
                      </FormDescription>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="isAutoConfirm"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>
                        {t("catalog.packages.form.isAutoConfirm.label")}
                      </FormLabel>
                      <FormControl>
                        <Select
                          value={field.value}
                          onValueChange={(value) => {
                            field.onChange(value);
                            field.onBlur();
                          }}
                          disabled={loading}
                        >
                          <SelectTrigger>
                            <SelectValue
                              placeholder={t(
                                "catalog.services.form.selectOption",
                              )}
                            />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="always">
                              {t("catalog.packages.form.isAutoConfirm.always")}
                            </SelectItem>
                            <SelectItem value="never">
                              {t("catalog.packages.form.isAutoConfirm.never")}
                            </SelectItem>
                            <SelectItem value="inherit">
                              {t("catalog.packages.form.isAutoConfirm.inherit")}
                            </SelectItem>
                          </SelectContent>
                        </Select>
                      </FormControl>
                      <FormDescription>
                        {t("catalog.packages.form.isAutoConfirm.tooltip")}
                      </FormDescription>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </CardContent>
            </Card>
          </div>
          <EligibleStaff form={form} disabled={loading} />
          <SaveButton form={form} isLoading={loading} />
        </form>
      </div>
    </Form>
  );
};
