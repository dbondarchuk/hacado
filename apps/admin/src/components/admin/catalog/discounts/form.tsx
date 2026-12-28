"use client";

import {
  applyProposalFieldsToForm,
  useAvoFormSurface,
} from "@/components/admin/avo";
import type { AvoProposal } from "@hacado/ai-avo/contracts";
import { discountsApi } from "@hacado/api-sdk/admin/discounts";
import { useI18n } from "@hacado/i18n/client";
import {
  discountTypes,
  DiscountUpdateModel,
  getDiscountSchemaWithUniqueCheck,
} from "@hacado/types/booking";
import { DatabaseId } from "@hacado/types/database";
import { AddonSelector } from "@hacado/ui-admin/addon-selector";
import { NameIdentityBar } from "@hacado/ui-admin/name-identity-bar";
import { NonSortable } from "@hacado/ui-admin/non-sortable";
import { PackageSelector } from "@hacado/ui-admin/package-selector";
import { PageHeader } from "@hacado/ui-admin/page-header";
import { SaveButton } from "@hacado/ui-admin/save-button";
import { ServiceSelector } from "@hacado/ui-admin/service-selector";
import { SwitchCardFormItem } from "@hacado/ui-admin/switch-card-form-item";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@hacado/ui/alert-dialog";
import { Breadcrumbs } from "@hacado/ui/breadcrumbs";
import { Button } from "@hacado/ui/button";
import {
  Card,
  CardContent,
  CardHeader,
  cardSectionTitleClassName,
  CardTitle,
} from "@hacado/ui/card";
import { cn } from "@hacado/ui/cn";
import { Combobox } from "@hacado/ui/combobox";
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
import { use12HourFormat, useDebounceCacheFn } from "@hacado/ui/hooks";
import { Input } from "@hacado/ui/input";
import {
  InputGroup,
  InputGroupAddon,
  InputGroupAddonClasses,
  InputGroupInput,
  InputGroupInputClasses,
} from "@hacado/ui/input-group";
import { Label } from "@hacado/ui/label";
import { toastPromise } from "@hacado/ui/sonner";
import { DateTimeInput } from "@hacado/ui/time-picker";
import { zodResolver } from "@hookform/resolvers/zod";
import { PlusCircle, Trash } from "lucide-react";
import { useRouter } from "next/navigation";
import React, { useMemo } from "react";
import { useFieldArray, useForm, UseFormReturn } from "react-hook-form";
import * as z from "zod";

const DiscountLimitCard: React.FC<{
  disabled?: boolean;
  index: number;
  form: UseFormReturn<DiscountUpdateModel>;
  limit: NonNullable<DiscountUpdateModel["limitTo"]>[number];
  remove: () => void;
}> = ({ limit, form, index, disabled, remove }) => {
  const t = useI18n("admin");
  const options = useFieldArray({
    control: form.control,
    name: `limitTo.${index}.options`,
  });

  const addons = useFieldArray({
    control: form.control,
    name: `limitTo.${index}.addons`,
  });

  const packages = useFieldArray({
    control: form.control,
    name: `limitTo.${index}.packages`,
  });

  return (
    <Card>
      <CardHeader className="justify-between relative flex flex-row border-b px-3 py-3 w-full items-center">
        <div className="flex flex-row items-center gap-2">
          <span className={cardSectionTitleClassName}>
            {t("catalog.discounts.form.limitTo")}
          </span>
        </div>
        <AlertDialog>
          <AlertDialogTrigger asChild>
            <Button
              disabled={disabled}
              variant="ghost-destructive"
              size="icon"
              className="self-start max-md:w-full"
              type="button"
              title={t("catalog.discounts.form.removeLimit")}
            >
              <Trash />{" "}
              <span className="md:hidden">
                {t("catalog.discounts.form.removeLimit")}
              </span>
            </Button>
          </AlertDialogTrigger>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>
                {t("catalog.discounts.form.removeLimitTitle")}
              </AlertDialogTitle>
              <AlertDialogDescription>
                <p>{t("catalog.discounts.form.removeLimitDescription")}</p>
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>
                {t("catalog.discounts.form.cancel")}
              </AlertDialogCancel>
              <AlertDialogAction asChild variant="destructive">
                <Button onClick={remove}>
                  {t("catalog.discounts.form.delete")}
                </Button>
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      </CardHeader>
      <CardContent className="py-6 flex flex-col gap-6">
        <div className="flex flex-col gap-4 md:items-center md:grid md:grid-cols-[minmax(0,_1fr),50px,minmax(0,_1fr)]">
          <div className="flex flex-col gap-4">
            <Label>{t("catalog.discounts.form.optionsLabel")}</Label>
            {(options.fields || []).map((option, optionsIndex) => (
              <FormField
                key={optionsIndex}
                control={form.control}
                name={`limitTo.${index}.options.${optionsIndex}`}
                render={({ field }) => (
                  <FormItem>
                    <FormControl>
                      <InputGroup>
                        <ServiceSelector
                          className={cn(
                            InputGroupInputClasses(),
                            "[&>button]:rounded-r-none [&>button]:border-r-0  w-full flex-1",
                          )}
                          onItemSelect={(id) => {
                            field.onChange({ id });
                            field.onBlur();
                          }}
                          value={field.value?.id}
                          disabled={disabled}
                        />
                        <InputGroupAddon>
                          <Button
                            variant="ghost-destructive"
                            size="icon"
                            className={cn(InputGroupAddonClasses(), "px-2")}
                            onClick={() => options.remove(optionsIndex)}
                          >
                            <Trash />
                          </Button>
                        </InputGroupAddon>
                      </InputGroup>
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            ))}
            {!options.fields?.length && (
              <div className={cn(cardSectionTitleClassName, "text-center")}>
                {t("catalog.discounts.form.anyOption")}
              </div>
            )}
            <Button
              variant="outline"
              className="w-full"
              onClick={() => options.append({ id: null as any })}
            >
              <PlusCircle /> {t("catalog.discounts.form.addNew")}
            </Button>
          </div>
          <Label className={cn(cardSectionTitleClassName, "text-center")}>
            {t("catalog.discounts.form.withLabel")}
          </Label>
          <div className="flex flex-col gap-4">
            <Label>{t("catalog.discounts.form.addonsLabel")}</Label>
            {(addons.fields || []).map((addon, addonsIndex) => (
              <FormField
                key={addonsIndex}
                control={form.control}
                name={`limitTo.${index}.addons.${addonsIndex}`}
                render={({ field }) => (
                  <FormItem>
                    <FormControl>
                      <div className="flex flex-row gap-2">
                        <InputGroup className="w-full">
                          <AddonSelector
                            multi
                            onItemSelect={(ids) => {
                              field.onChange({
                                ids: ids.map((id) => ({ id })),
                              });

                              field.onBlur();
                            }}
                            value={field.value?.ids?.map((v) => v.id) ?? []}
                            disabled={disabled}
                            className={cn(
                              InputGroupInputClasses(),
                              "[&>button]:rounded-r-none [&>button]:border-r-0  w-full flex-1",
                            )}
                          />
                          <InputGroupAddon>
                            <Button
                              variant="ghost-destructive"
                              size="icon"
                              onClick={() => addons.remove(addonsIndex)}
                              className={cn(InputGroupAddonClasses(), "px-2")}
                            >
                              <Trash />
                            </Button>
                          </InputGroupAddon>
                        </InputGroup>
                      </div>
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            ))}
            {!addons.fields?.length && (
              <div className={cn(cardSectionTitleClassName, "text-center")}>
                {t("catalog.discounts.form.anyAddon")}
              </div>
            )}
            <Button
              variant="outline"
              className="w-full"
              onClick={() => addons.append({ ids: [] })}
            >
              <PlusCircle /> {t("catalog.discounts.form.addNew")}
            </Button>
          </div>
        </div>
        <Label className={cn(cardSectionTitleClassName, "text-center")}>
          {t("catalog.discounts.form.orLabel")}
        </Label>
        <div className="flex flex-col gap-4">
          <Label>{t("catalog.discounts.form.packagesLabel")}</Label>
          {(packages.fields || []).map((pkg, packagesIndex) => (
            <FormField
              key={packagesIndex}
              control={form.control}
              name={`limitTo.${index}.packages.${packagesIndex}`}
              render={({ field }) => (
                <FormItem>
                  <FormControl>
                    <InputGroup>
                      <PackageSelector
                        className={cn(
                          InputGroupInputClasses(),
                          "[&>button]:rounded-r-none [&>button]:border-r-0  w-full flex-1",
                        )}
                        onItemSelect={(id) => {
                          field.onChange({ id });
                          field.onBlur();
                        }}
                        value={field.value?.id}
                        disabled={disabled}
                      />
                      <InputGroupAddon>
                        <Button
                          variant="ghost-destructive"
                          size="icon"
                          className={cn(InputGroupAddonClasses(), "px-2")}
                          onClick={() => packages.remove(packagesIndex)}
                        >
                          <Trash />
                        </Button>
                      </InputGroupAddon>
                    </InputGroup>
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
          ))}
          {!packages.fields?.length && (
            <div className={cn(cardSectionTitleClassName, "text-center")}>
              {t("catalog.discounts.form.anyPackage")}
            </div>
          )}
          <Button
            variant="outline"
            className="w-full"
            onClick={() => packages.append({ id: null as any })}
          >
            <PlusCircle /> {t("catalog.discounts.form.addNew")}
          </Button>
        </div>
      </CardContent>
    </Card>
  );
};

export const DiscountForm: React.FC<{
  initialData?: DiscountUpdateModel & Partial<DatabaseId>;
  onCreated?: (id: string, name: string) => void;
  onDraftSave?: (draft: DiscountUpdateModel) => void;
}> = ({ initialData, onCreated, onDraftSave }) => {
  const t = useI18n();
  const timeFormat = t("ui.timePicker.format");
  const uses12HourFormat = use12HourFormat();
  const currencySymbol = useCurrencySymbol();

  const cachedDiscountNameAndCodeCheck = useDebounceCacheFn(
    discountsApi.checkDiscountNameAndCode,
    300,
  );

  const formSchema = getDiscountSchemaWithUniqueCheck(
    (name, codes) =>
      cachedDiscountNameAndCodeCheck(
        name,
        codes?.filter((code) => !!code) ?? [],
        initialData?._id,
      ),
    "discounts.name.unique",
    "discounts.code.unique",
  );

  type FormValues = z.infer<typeof formSchema>;

  const [loading, setLoading] = React.useState(false);
  const router = useRouter();
  const form = useForm<FormValues>({
    resolver: zodResolver(formSchema),
    mode: "all",
    reValidateMode: "onChange",
    defaultValues: initialData || {
      type: "percentage",
      enabled: true,
      codes: [],
    },
  });

  const discountId = initialData?._id;
  const [discountName, discountType, discountValue, discountEnabled, codes] =
    form.watch(["name", "type", "value", "enabled", "codes"]);

  useAvoFormSurface(
    {
      surface: "catalog",
      entityType: "discount",
      entityId: discountId ?? null,
      mode: discountId ? "edit" : "create",
      getSummary: () => ({
        name: discountName || undefined,
        title: discountName || undefined,
        type: discountType || undefined,
        value: discountValue ?? undefined,
        codes: codes?.filter(Boolean),
        enabled: discountEnabled,
      }),
      fillForm: (proposal: AvoProposal) => {
        if (proposal.kind !== "catalog") return;

        const payload = proposal.payload;
        if (!payload || typeof payload !== "object") return;

        const record = payload as Record<string, unknown>;
        const entityType =
          typeof record.entityType === "string" ? record.entityType : undefined;

        if (entityType && entityType !== "discount") return;

        applyProposalFieldsToForm(
          form.setValue as (
            name: string,
            value: unknown,
            options?: object,
          ) => void,
          record,
          ["name", "type", "value", "enabled"],
        );

        if (Array.isArray(record.codes)) {
          form.setValue(
            "codes",
            record.codes.filter(
              (code): code is string => typeof code === "string",
            ),
            { shouldDirty: true, shouldValidate: true },
          );
        }
      },
    },
    [
      discountId,
      discountName,
      discountType,
      discountValue,
      discountEnabled,
      codes,
    ],
  );

  const onSubmit = async (data: FormValues) => {
    if (onDraftSave) {
      onDraftSave(data);
      return;
    }

    try {
      setLoading(true);

      const fn = async () => {
        if (!initialData?._id) {
          const { _id } = await discountsApi.createDiscount(data);
          if (onCreated) onCreated(_id, data.name);
          else router.push(`/dashboard/catalog/discounts/${_id}`);
        } else {
          await discountsApi.updateDiscount(initialData._id, data);

          router.refresh();
        }
      };

      await toastPromise(fn(), {
        success: t("admin.catalog.discounts.form.toasts.changesSaved"),
        error: t("admin.catalog.discounts.form.toasts.requestError"),
      });
    } catch (error: any) {
      console.error(error);
    } finally {
      setLoading(false);
    }
  };

  const limitTo = useFieldArray({
    control: form.control,
    name: "limitTo",
  });

  const onAddCode = () => {
    if (codes && codes.length >= 10) return;

    form.setValue("codes", [...(codes ?? []), ""]);
    form.trigger("codes");
  };

  const onCodeRemove = (index: number) => {
    const newValue = [...codes];
    newValue.splice(index, 1);
    form.setValue("codes", newValue);

    form.trigger("codes");
  };

  const codesState = form.getFieldState("codes");
  const isNew = !initialData?._id;
  const breadcrumbItems = useMemo(
    () => [
      { title: t("admin.navigation.dashboard"), link: "/dashboard" },
      { title: t("admin.navigation.catalog"), link: "/dashboard/catalog" },
      {
        title: t("admin.navigation.discounts"),
        link: "/dashboard/catalog/discounts",
      },
      {
        title: isNew
          ? t("admin.catalog.discounts.newTitle")
          : t("admin.catalog.discounts.editDescription"),
        link: isNew
          ? "/dashboard/catalog/discounts/new"
          : `/dashboard/catalog/discounts/${initialData?._id}`,
      },
    ],
    [initialData?._id, isNew, t],
  );

  return (
    <Form {...form}>
      <div className="flex flex-1 flex-col gap-4">
        {!onCreated && !onDraftSave && <Breadcrumbs items={breadcrumbItems} />}
        <PageHeader
          text={
            <div className="my-2 w-full min-w-0">
              <NameIdentityBar
                layout="inline"
                loading={loading}
                isNew={isNew}
                label={t("admin.catalog.discounts.form.name")}
                placeholder={t("admin.catalog.discounts.form.namePlaceholder")}
                description={t("admin.catalog.discounts.form.nameTooltip")}
              />
            </div>
          }
        />
        <form
          onSubmit={form.handleSubmit(onSubmit)}
          className="w-full space-y-8"
        >
          <div className="flex flex-col gap-4">
            <FormField
              control={form.control}
              name="enabled"
              render={({ field }) => (
                <SwitchCardFormItem
                  label={t("admin.catalog.discounts.form.active")}
                  description={t("admin.catalog.discounts.form.enabledTooltip")}
                  checked={field.value === true}
                  disabled={loading}
                  onCheckedChange={(checked) => {
                    field.onChange(checked);
                    field.onBlur();
                  }}
                />
              )}
            />
            <Card>
              <CardHeader className="border-b">
                <CardTitle variant="section">
                  {t("admin.catalog.discounts.form.details")}
                </CardTitle>
              </CardHeader>
              <CardContent className="grid grid-cols-1 gap-4 pt-6 md:grid-cols-2">
                <FormField
                  control={form.control}
                  name="type"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabelWithRequiredIndicator required>
                        {t("admin.catalog.discounts.form.type")}
                      </FormLabelWithRequiredIndicator>
                      <FormControl>
                        <Combobox
                          disabled={loading}
                          className="flex w-full font-normal text-lg"
                          values={discountTypes.map((type) => ({
                            value: type,
                            label: t(
                              `admin.common.labels.discountType.${type}`,
                            ),
                          }))}
                          searchLabel={t(
                            "admin.catalog.discounts.form.typePlaceholder",
                          )}
                          value={field.value}
                          onItemSelect={(item) => {
                            field.onChange(item);
                            field.onBlur();
                          }}
                        />
                      </FormControl>
                      <FormDescription>
                        {t("admin.catalog.discounts.form.typeTooltip")}
                      </FormDescription>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="value"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>
                        {t("admin.catalog.discounts.form.value")}
                      </FormLabel>
                      <FormControl>
                        <InputGroup>
                          {discountType === "amount" && (
                            <InputGroupAddon
                              className={InputGroupAddonClasses({
                                variant: "prefix",
                              })}
                            >
                              {currencySymbol}
                            </InputGroupAddon>
                          )}
                          <InputGroupInput>
                            <Input
                              disabled={loading}
                              placeholder="15"
                              type="number"
                              className={InputGroupInputClasses({
                                variant:
                                  discountType === "percentage"
                                    ? "suffix"
                                    : "prefix",
                              })}
                              {...field}
                              onBlur={() => {
                                field.onBlur();
                                form.trigger("type");
                              }}
                            />
                          </InputGroupInput>
                          {discountType === "percentage" && (
                            <InputGroupAddon
                              className={InputGroupAddonClasses({
                                variant: "suffix",
                              })}
                            >
                              %
                            </InputGroupAddon>
                          )}
                        </InputGroup>
                      </FormControl>
                      <FormDescription>
                        {t("admin.catalog.discounts.form.valueTooltip")}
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
                  {t("admin.catalog.discounts.form.dates")}
                </CardTitle>
              </CardHeader>
              <CardContent className="grid grid-cols-1 gap-4 pt-6 md:grid-cols-2">
                <FormField
                  control={form.control}
                  name="startDate"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>
                        {t("admin.catalog.discounts.form.startDate")}
                      </FormLabel>
                      <FormControl>
                        <DateTimeInput
                          disabled={loading}
                          clearable
                          format={timeFormat}
                          use12HourFormat={uses12HourFormat}
                          {...field}
                          onChange={(date) => {
                            field.onChange(date);
                            field.onBlur();
                          }}
                        />
                      </FormControl>
                      <FormDescription>
                        {t("admin.catalog.discounts.form.startDateTooltip")}
                        <span className="block">
                          {t("admin.common.optional")}
                        </span>
                      </FormDescription>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="endDate"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>
                        {t("admin.catalog.discounts.form.endDate")}
                      </FormLabel>
                      <FormControl>
                        <DateTimeInput
                          disabled={loading}
                          clearable
                          format={timeFormat}
                          use12HourFormat={uses12HourFormat}
                          {...field}
                          onChange={(date) => {
                            field.onChange(date);
                            field.onBlur();
                          }}
                        />
                      </FormControl>
                      <FormDescription>
                        {t("admin.catalog.discounts.form.endDateTooltip")}
                        <span className="block">
                          {t("admin.common.optional")}
                        </span>
                      </FormDescription>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="appointmentStartDate"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>
                        {t("admin.catalog.discounts.form.appointmentStartDate")}
                      </FormLabel>
                      <FormControl>
                        <DateTimeInput
                          disabled={loading}
                          clearable
                          format={timeFormat}
                          use12HourFormat={uses12HourFormat}
                          {...field}
                          onChange={(date) => {
                            field.onChange(date);
                            field.onBlur();
                          }}
                        />
                      </FormControl>
                      <FormDescription>
                        {t(
                          "admin.catalog.discounts.form.appointmentStartDateTooltip",
                        )}
                        <span className="block">
                          {t("admin.common.optional")}
                        </span>
                      </FormDescription>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="appointmentEndDate"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>
                        {t("admin.catalog.discounts.form.appointmentEndDate")}
                      </FormLabel>
                      <FormControl>
                        <DateTimeInput
                          disabled={loading}
                          clearable
                          format={timeFormat}
                          use12HourFormat={uses12HourFormat}
                          {...field}
                          onChange={(date) => {
                            field.onChange(date);
                            field.onBlur();
                          }}
                        />
                      </FormControl>
                      <FormDescription>
                        {t(
                          "admin.catalog.discounts.form.appointmentEndDateTooltip",
                        )}
                        <span className="block">
                          {t("admin.common.optional")}
                        </span>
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
                  {t("admin.catalog.discounts.form.maximumUses")}
                </CardTitle>
              </CardHeader>
              <CardContent className="grid grid-cols-1 gap-4 pt-6 md:grid-cols-2">
                <FormField
                  control={form.control}
                  name="maxUsage"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>
                        {t("admin.catalog.discounts.form.maxUsage")}
                      </FormLabel>
                      <FormControl>
                        <Input
                          disabled={loading}
                          placeholder="3"
                          type="number"
                          {...field}
                        />
                      </FormControl>
                      <FormDescription>
                        {t("admin.catalog.discounts.form.maxUsageTooltip")}
                        <span className="block">
                          {t("admin.common.optional")}
                        </span>
                      </FormDescription>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="maxUsagePerCustomer"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>
                        {t("admin.catalog.discounts.form.maxUsagePerCustomer")}
                      </FormLabel>
                      <FormControl>
                        <Input
                          disabled={loading}
                          placeholder="3"
                          type="number"
                          {...field}
                        />
                      </FormControl>
                      <FormDescription>
                        {t(
                          "admin.catalog.discounts.form.maxUsagePerCustomerTooltip",
                        )}
                        <span className="block">
                          {t("admin.common.optional")}
                        </span>
                      </FormDescription>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </CardContent>
            </Card>

            <FormField
              control={form.control}
              name="codes"
              render={(codesField) => (
                <NonSortable
                  title={
                    <span
                      className={cn(codesState.invalid && "text-destructive")}
                    >
                      {t("admin.catalog.discounts.form.codes")}
                    </span>
                  }
                  ids={codes || []}
                  onAdd={() => onAddCode()}
                  disabled={loading}
                  disabledAdd={codes && codes.length >= 10}
                >
                  <div className="flex flex-col px-2 py-2 gap-4">
                    {(codes || []).map((code, index) => (
                      <FormField
                        key={index}
                        control={form.control}
                        name={`codes.${index}`}
                        render={({ field }) => (
                          <FormItem>
                            <FormControl>
                              <InputGroup>
                                <Input
                                  disabled={loading}
                                  placeholder="SALE15"
                                  className={cn(
                                    InputGroupInputClasses(),
                                    "flex-1",
                                  )}
                                  {...field}
                                />
                                <InputGroupAddon>
                                  <Button
                                    variant="ghost-destructive"
                                    size="icon"
                                    className={cn(
                                      InputGroupAddonClasses(),
                                      "px-2",
                                    )}
                                    onClick={() => onCodeRemove(index)}
                                  >
                                    <Trash />
                                  </Button>
                                </InputGroupAddon>
                              </InputGroup>
                            </FormControl>
                            <FormMessage />
                          </FormItem>
                        )}
                      />
                    ))}
                    <FormMessage />
                  </div>
                </NonSortable>
              )}
            />

            <NonSortable
              title={t("admin.catalog.discounts.form.limitTo")}
              ids={limitTo.fields.map((f) => f.id)}
              onAdd={() => limitTo.append({})}
              disabled={loading}
            >
              <div className="flex flex-col gap-4">
                {limitTo.fields.map((limit, index) => (
                  <DiscountLimitCard
                    key={index}
                    form={form}
                    index={index}
                    limit={limit}
                    disabled={loading}
                    remove={() => limitTo.remove(index)}
                  />
                ))}
                {!limitTo.fields?.length && (
                  <div className="flex flex-col gap-4 px-2 py-4 border rounded bg-card text-base">
                    {t("admin.catalog.discounts.form.anyOptionOrAddon")}
                  </div>
                )}

                <div className="text-sm text-muted-foreground">
                  {t("admin.catalog.discounts.form.limitToDescription")}
                </div>
              </div>
            </NonSortable>
          </div>
          {onDraftSave ? (
            <div className="sticky bottom-0 flex justify-end border-t bg-background py-4">
              <Button type="submit" disabled={loading}>
                {t("admin.avoInsights.saveDiscountDraft")}
              </Button>
            </div>
          ) : (
            <SaveButton form={form} />
          )}
        </form>
      </div>
    </Form>
  );
};
