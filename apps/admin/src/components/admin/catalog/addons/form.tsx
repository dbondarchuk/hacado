"use client";

import {
  applyProposalFieldsToForm,
  useAvoFormSurface,
} from "@/components/admin/avo";
import type { AvoProposal } from "@hacado/ai-avo/contracts";
import { addonsApi } from "@hacado/api-sdk/admin/addons";
import { useI18n } from "@hacado/i18n/client";
import { MarkdownEditor } from "@hacado/rte-inline";
import {
  AppointmentAddonUpdateModel,
  getAppointmentAddonSchemaWithUniqueCheck,
  normalizeAddonStaffOverrides,
} from "@hacado/types/booking";
import { DatabaseId, WithDatabaseId } from "@hacado/types/database";
import { NameIdentityBar } from "@hacado/ui-admin/name-identity-bar";
import { PageHeader } from "@hacado/ui-admin/page-header";
import { SaveButton } from "@hacado/ui-admin/save-button";
import { Sortable } from "@hacado/ui-admin/sortable";
import { Breadcrumbs } from "@hacado/ui/breadcrumbs";
import { Card, CardContent, CardHeader, CardTitle } from "@hacado/ui/card";
import { useCurrencySymbol } from "@hacado/ui/context";
import { DurationInput } from "@hacado/ui/duration-input";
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
import { toastPromise } from "@hacado/ui/sonner";
import { zodResolver } from "@hookform/resolvers/zod";
import { useRouter } from "next/navigation";
import React, { useMemo } from "react";
import { useFieldArray, useForm, type Resolver } from "react-hook-form";
import * as z from "zod";
import { FieldSelectCard } from "../field-select-card";
import { StaffOverrides } from "./staff-overrides";

export const AddonForm: React.FC<{
  initialData?: AppointmentAddonUpdateModel & Partial<DatabaseId>;
}> = ({ initialData }) => {
  const t = useI18n("admin");
  const currencySymbol = useCurrencySymbol();
  const descriptionLabelId = React.useId();

  const cachedUniqueNameCheck = useDebounceCacheFn(
    addonsApi.checkAddonUniqueName,
    300,
  );

  const formSchema = getAppointmentAddonSchemaWithUniqueCheck(
    (name) => cachedUniqueNameCheck(name, initialData?._id),
    "addons.name.unique",
  );

  type FormValues = z.infer<typeof formSchema>;

  const [loading, setLoading] = React.useState(false);
  const router = useRouter();
  const form = useForm<FormValues>({
    resolver: zodResolver(formSchema) as Resolver<FormValues>,
    mode: "all",
    reValidateMode: "onChange",
    defaultValues: initialData || {},
  });

  const addonId = initialData?._id;
  const [addonName, addonDescription, addonDuration, addonPrice] = form.watch([
    "name",
    "description",
    "duration",
    "price",
  ]);

  useAvoFormSurface(
    {
      surface: "catalog",
      entityType: "addon",
      entityId: addonId ?? null,
      mode: addonId ? "edit" : "create",
      getSummary: () => ({
        name: addonName || undefined,
        title: addonName || undefined,
        description: addonDescription || undefined,
        duration: addonDuration ?? undefined,
        durationMinutes: addonDuration ?? undefined,
        price: addonPrice ?? undefined,
      }),
      fillForm: (proposal: AvoProposal) => {
        if (proposal.kind !== "catalog") return;

        const payload = proposal.payload;
        if (!payload || typeof payload !== "object") return;

        const record = payload as Record<string, unknown>;
        const entityType =
          typeof record.entityType === "string" ? record.entityType : undefined;

        if (entityType && entityType !== "addon") return;

        applyProposalFieldsToForm(
          form.setValue as (
            name: string,
            value: unknown,
            options?: object,
          ) => void,
          record,
          ["name", "description", "duration", "price"],
        );
      },
    },
    [addonId, addonName, addonDescription, addonDuration, addonPrice],
  );

  const onSubmit = async (data: FormValues) => {
    try {
      setLoading(true);

      const payload = {
        ...data,
        staff: normalizeAddonStaffOverrides(data.staff),
      };

      const fn = async () => {
        if (!initialData?._id) {
          const { _id } = await addonsApi.createAddon(payload);
          router.push(`/dashboard/catalog/addons/${_id}`);
        } else {
          await addonsApi.updateAddon(initialData._id, payload);

          router.refresh();
        }
      };

      await toastPromise(fn(), {
        success: t("catalog.addons.form.toasts.changesSaved"),
        error: t("catalog.addons.form.toasts.requestError"),
      });
    } catch (error: any) {
      console.error(error);
    } finally {
      setLoading(false);
    }
  };

  const {
    fields: fieldsFields,
    append: appendField,
    remove: removeField,
    swap: swapFields,
    update: updateField,
  } = useFieldArray({
    control: form.control,
    name: "fields",
    keyName: "fields_id",
  });

  const fieldsFieldsIds = fieldsFields.map((x) => x.fields_id);

  const sortFields = (activeId: string, overId: string) => {
    const activeIndex = fieldsFields.findIndex((x) => x.fields_id === activeId);

    const overIndex = fieldsFields.findIndex((x) => x.fields_id === overId);

    if (activeIndex < 0 || overIndex < 0) return;

    swapFields(activeIndex, overIndex);
  };

  const addNewField = () => {
    appendField({
      id: "",
    });
  };

  const isNew = !initialData?._id;
  const breadcrumbItems = useMemo(
    () => [
      { title: t("navigation.dashboard"), link: "/dashboard" },
      { title: t("navigation.catalog"), link: "/dashboard/catalog" },
      { title: t("navigation.addons"), link: "/dashboard/catalog/addons" },
      {
        title: isNew
          ? t("catalog.addons.newTitle")
          : t("catalog.addons.editDescription"),
        link: isNew
          ? "/dashboard/catalog/addons/new"
          : `/dashboard/catalog/addons/${initialData?._id}`,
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
                label={t("catalog.addons.form.name")}
                placeholder={t("catalog.addons.form.namePlaceholder")}
                description={t("catalog.addons.form.nameTooltip")}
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
                  {t("catalog.addons.form.details")}
                </CardTitle>
              </CardHeader>
              <CardContent className="flex flex-col gap-4 pt-6">
                <FormField
                  control={form.control}
                  name="description"
                  render={({ field }) => (
                    <FormItem className="min-w-0">
                      <FormLabelWithRequiredIndicator id={descriptionLabelId}>
                        {t("catalog.addons.form.description")}
                      </FormLabelWithRequiredIndicator>
                      <FormControl>
                        <MarkdownEditor
                          fixedToolbar
                          className="w-full min-w-0 break-words whitespace-pre-wrap bg-background px-4 pt-4 pb-24"
                          disabled={loading}
                          value={field.value ?? ""}
                          aria-labelledby={descriptionLabelId}
                          onBlur={field.onBlur}
                          onChange={(v) => {
                            field.onChange(v);
                            field.onBlur();
                          }}
                        />
                      </FormControl>
                      <FormDescription>
                        {t("catalog.addons.form.descriptionTooltip")}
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
                  {t("catalog.addons.form.durationAndPrice")}
                </CardTitle>
              </CardHeader>
              <CardContent className="grid grid-cols-1 gap-4 pt-6 md:grid-cols-2">
                <FormField
                  control={form.control}
                  name="duration"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>{t("catalog.addons.form.duration")}</FormLabel>
                      <FormControl>
                        <DurationInput {...field} disabled={loading} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="price"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>{t("catalog.addons.form.price")}</FormLabel>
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
                                "catalog.addons.form.pricePlaceholder",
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
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </CardContent>
            </Card>
            <Sortable
              title={t("catalog.addons.form.fields")}
              ids={fieldsFieldsIds}
              onSort={sortFields}
              onAdd={addNewField}
            >
              <div className="flex flex-grow flex-col gap-4">
                {fieldsFields.map((item, index) => {
                  return (
                    <FieldSelectCard
                      form={form}
                      type="addon"
                      item={item as WithDatabaseId<any>}
                      key={(item as WithDatabaseId<any>).id}
                      name={`fields.${index}`}
                      disabled={loading}
                      remove={() => removeField(index)}
                      excludeIds={form
                        .getValues("fields")
                        ?.filter(
                          ({ id }) =>
                            id !== form.getValues(`fields.${index}`)?.id,
                        )
                        .map(({ id }) => id)}
                    />
                  );
                })}
              </div>
            </Sortable>
          </div>
          <StaffOverrides form={form} disabled={loading} />
          <SaveButton form={form} />
        </form>
      </div>
    </Form>
  );
};
