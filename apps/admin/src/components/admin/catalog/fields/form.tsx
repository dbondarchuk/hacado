"use client";

import {
  applyProposalFieldsToForm,
  useAvoFormSurface,
} from "@/components/admin/avo";
import type { AvoProposal } from "@hacado/ai-avo/contracts";
import { fieldsApi } from "@hacado/api-sdk/admin/fields";
import { useI18n } from "@hacado/i18n/client";
import { MarkdownEditor } from "@hacado/rte-inline";
import {
  fieldTypes,
  fileFieldAcceptItemSchema,
  getFieldSchemaWithUniqueCheck,
  ServiceFieldUpdateModel,
} from "@hacado/types/booking";
import { DatabaseId } from "@hacado/types/database";
import { NameIdentityBar } from "@hacado/ui-admin/name-identity-bar";
import { PageHeader } from "@hacado/ui-admin/page-header";
import { SaveButton } from "@hacado/ui-admin/save-button";
import { Sortable } from "@hacado/ui-admin/sortable";
import { SwitchCardFormItem } from "@hacado/ui-admin/switch-card-form-item";
import { Breadcrumbs } from "@hacado/ui/breadcrumbs";
import { Button } from "@hacado/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@hacado/ui/card";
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
import { useDebounceCacheFn } from "@hacado/ui/hooks";
import { Input } from "@hacado/ui/input";
import {
  InputGroup,
  InputGroupAddon,
  InputGroupAddonClasses,
  InputGroupInput,
  InputGroupInputClasses,
} from "@hacado/ui/input-group";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@hacado/ui/select";
import { toastPromise } from "@hacado/ui/sonner";
import { TagInput } from "@hacado/ui/tag-input";
import { zodResolver } from "@hookform/resolvers/zod";
import { useRouter } from "next/navigation";
import React, { useMemo } from "react";
import { useFieldArray, useForm, useFormState } from "react-hook-form";
import * as z from "zod";
import { SelectFieldOptionCard } from "./select-field-option-card";

const fileTypes = {
  "image/*": "Images",
  "video/*": "Videos",
  "audio/*": "Audios",
  ".doc,.docx,.pdf": "Documents",
};

const FileTypePickerTag = ({
  onAdd,
}: {
  onAdd: (value: string | string[]) => void;
}) => {
  const t = useI18n("admin");
  const [value, setValue] = React.useState<keyof typeof fileTypes | undefined>(
    "image/*",
  );

  return (
    <div className="flex flex-col gap-2 p-3">
      <Select
        value={value}
        onValueChange={(value) => {
          setValue(value as keyof typeof fileTypes);
        }}
      >
        <SelectTrigger className="w-full">
          <SelectValue placeholder={t("catalog.fields.form.fileTypes")} />
        </SelectTrigger>
        <SelectContent side="bottom">
          {Object.entries(fileTypes).map(([step, label]) => (
            <SelectItem key={step} value={step}>
              {label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
      <Button
        type="button"
        variant="default"
        className="w-full"
        onClick={() => {
          if (!value) return;

          onAdd(value.split(","));
        }}
      >
        {t("catalog.fields.form.addOption")}
      </Button>
    </div>
  );
};

export const ServiceFieldForm: React.FC<{
  initialData?: ServiceFieldUpdateModel & Partial<DatabaseId>;
}> = ({ initialData }) => {
  const t = useI18n("admin");

  const cachedUniqueNameCheck = useDebounceCacheFn(
    fieldsApi.checkFieldUniqueName,
    300,
  );

  const formSchema = getFieldSchemaWithUniqueCheck(
    (name) => cachedUniqueNameCheck(name, initialData?._id),
    "fields.name.unique",
  );

  type FormValues = z.infer<typeof formSchema>;

  const [loading, setLoading] = React.useState(false);
  const router = useRouter();
  const form = useForm<FormValues>({
    resolver: zodResolver(formSchema),
    mode: "all",
    reValidateMode: "onChange",
    defaultValues: initialData || {
      type: "oneLine",
    },
  });

  const fieldId = initialData?._id;
  const [fieldName, fieldType, fieldRequired] = form.watch([
    "name",
    "type",
    "required",
  ]);

  useAvoFormSurface(
    {
      surface: "catalog",
      entityType: "field",
      entityId: fieldId ?? null,
      mode: fieldId ? "edit" : "create",
      getSummary: () => ({
        name: fieldName || undefined,
        title: fieldName || undefined,
        type: fieldType || undefined,
        required: fieldRequired,
      }),
      fillForm: (proposal: AvoProposal) => {
        if (proposal.kind !== "catalog") return;

        const payload = proposal.payload;
        if (!payload || typeof payload !== "object") return;

        const record = payload as Record<string, unknown>;
        const entityType =
          typeof record.entityType === "string" ? record.entityType : undefined;

        if (entityType && entityType !== "field") return;

        applyProposalFieldsToForm(
          form.setValue as (
            name: string,
            value: unknown,
            options?: object,
          ) => void,
          record,
          ["name", "type", "required"],
        );
      },
    },
    [fieldId, fieldName, fieldType, fieldRequired],
  );

  const onSubmit = async (data: FormValues) => {
    try {
      setLoading(true);

      const fn = async () => {
        if (!initialData?._id) {
          const { _id } = await fieldsApi.createField(data);
          router.push(`/dashboard/catalog/fields/${_id}`);
        } else {
          await fieldsApi.updateField(initialData._id, data);

          router.refresh();
        }
      };

      await toastPromise(fn(), {
        success: t("catalog.fields.form.toasts.changesSaved"),
        error: t("catalog.fields.form.toasts.requestError"),
      });
    } catch (error: any) {
      console.error(error);
    } finally {
      setLoading(false);
    }
  };

  const {
    fields: selectOptionsFields,
    append: appendSelectOption,
    remove: removeSelectOption,
    swap: swapSelectOptions,
  } = useFieldArray({
    control: form.control,
    name: `data.options`,
  });

  const sortSelectOptions = (activeId: string, overId: string) => {
    const activeIndex = selectOptionsFields.findIndex((x) => x.id === activeId);

    const overIndex = selectOptionsFields.findIndex((x) => x.id === overId);

    if (activeIndex < 0 || overIndex < 0) return;

    swapSelectOptions(activeIndex, overIndex);
  };

  const addNewSelectOption = () => {
    appendSelectOption({
      option: "",
    });

    form.trigger("data.options");
  };

  const optionsFormState = useFormState({
    control: form.control,
    name: "data.options",
  });

  const selectOptionsState = form.getFieldState(
    "data.options",
    optionsFormState,
  );

  const selectOptionsIds = selectOptionsFields.map((x) => x.id);

  const isNew = !initialData?._id;
  const pageTitle = isNew
    ? t("catalog.fields.newTitle")
    : t("catalog.fields.editDescription");

  const breadcrumbItems = useMemo(
    () => [
      { title: t("navigation.dashboard"), link: "/dashboard" },
      { title: t("navigation.catalog"), link: "/dashboard/catalog" },
      { title: t("navigation.fields"), link: "/dashboard/catalog/fields" },
      {
        title: pageTitle,
        mobileTitle: pageTitle,
        link: isNew
          ? "/dashboard/catalog/fields/new"
          : `/dashboard/catalog/fields/${initialData?._id}`,
      },
    ],
    [initialData?._id, isNew, pageTitle, t],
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
                label={t("catalog.fields.form.name")}
                placeholder={t("catalog.fields.form.namePlaceholder")}
                description={t("catalog.fields.form.nameTooltip")}
              />
            </div>
          }
        />
        <form
          onSubmit={form.handleSubmit(onSubmit)}
          className="w-full space-y-8"
        >
          <div className="flex min-w-0 flex-col gap-4">
            <Card>
              <CardHeader className="border-b">
                <CardTitle variant="section">
                  {t("catalog.fields.form.details")}
                </CardTitle>
              </CardHeader>
              <CardContent className="grid grid-cols-1 gap-4 pt-6 md:grid-cols-2">
                <FormField
                  control={form.control}
                  name="data.label"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabelWithRequiredIndicator required>
                        {t("catalog.fields.form.label")}
                      </FormLabelWithRequiredIndicator>
                      <FormControl>
                        <Input
                          disabled={loading}
                          placeholder={t(
                            "catalog.fields.form.labelPlaceholder",
                          )}
                          {...field}
                        />
                      </FormControl>
                      <FormDescription>
                        {t("catalog.fields.form.labelTooltip")}
                      </FormDescription>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="type"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabelWithRequiredIndicator required>
                        {t("catalog.fields.form.type")}
                      </FormLabelWithRequiredIndicator>
                      <FormControl>
                        <Combobox
                          disabled={loading}
                          className="flex w-full font-normal text-lg"
                          values={fieldTypes.map((type) => ({
                            value: type,
                            label: t(`common.labels.fieldType.${type}`),
                          }))}
                          searchLabel={t("catalog.fields.form.typePlaceholder")}
                          value={field.value}
                          onItemSelect={(item) => {
                            field.onChange(item);
                            field.onBlur();
                          }}
                        />
                      </FormControl>
                      <FormDescription>
                        {t("catalog.fields.form.typeTooltip")}
                      </FormDescription>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="data.description"
                  render={({ field }) => (
                    <FormItem className="min-w-0 md:col-span-2">
                      <FormLabel>
                        {t("catalog.fields.form.description")}
                      </FormLabel>
                      <FormControl>
                        <MarkdownEditor
                          fixedToolbar
                          aria-label={t("catalog.fields.form.description")}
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
                        {t("catalog.fields.form.descriptionTooltip")}
                      </FormDescription>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </CardContent>
            </Card>
            <FormField
              control={form.control}
              name="required"
              render={({ field }) => (
                <SwitchCardFormItem
                  label={t("catalog.fields.form.required")}
                  description={t("catalog.fields.form.requiredTooltip")}
                  checked={!!field.value}
                  disabled={loading}
                  onCheckedChange={(checked) => {
                    field.onChange(checked);
                    field.onBlur();
                  }}
                />
              )}
            />
            {fieldType === "file" && (
              <Card>
                <CardHeader className="border-b">
                  <CardTitle variant="section">
                    {t("catalog.fields.form.fileSettings")}
                  </CardTitle>
                </CardHeader>
                <CardContent className="grid grid-cols-1 gap-4 pt-6 md:grid-cols-2">
                  <FormField
                    control={form.control}
                    name="data.maxSizeMb"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>
                          {t("catalog.fields.form.maxSizeMbLabel")}
                        </FormLabel>
                        <FormControl>
                          <InputGroup>
                            <InputGroupInput>
                              <Input
                                disabled={loading}
                                placeholder={t(
                                  "catalog.fields.form.maxSizeMbPlaceholder",
                                )}
                                type="number"
                                className={InputGroupInputClasses()}
                                {...field}
                              />
                            </InputGroupInput>
                            <InputGroupAddon
                              className={InputGroupAddonClasses()}
                            >
                              MB
                            </InputGroupAddon>
                          </InputGroup>
                        </FormControl>
                        <FormDescription>
                          {t("catalog.fields.form.maxSizeMbTooltip")}
                        </FormDescription>
                        <FormMessage />
                      </FormItem>
                    )}
                  />

                  <FormField
                    control={form.control}
                    name="data.accept"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>
                          {t("catalog.fields.form.acceptedFilesLabel")}
                        </FormLabel>
                        <FormControl>
                          <TagInput
                            {...field}
                            readOnly
                            placeholder={t(
                              "catalog.fields.form.acceptedFilesPlaceholder",
                            )}
                            value={field.value}
                            onChange={(e) => {
                              field.onChange(e);
                              field.onBlur();
                            }}
                            tagValidator={fileFieldAcceptItemSchema}
                            addItemTemplate={FileTypePickerTag}
                          />
                        </FormControl>
                        <FormDescription>
                          {t("catalog.fields.form.acceptedFilesTooltip")}
                        </FormDescription>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                </CardContent>
              </Card>
            )}
            {fieldType === "select" && (
              <Sortable
                title={t("catalog.fields.form.optionsTitle")}
                ids={selectOptionsIds}
                onSort={sortSelectOptions}
                onAdd={addNewSelectOption}
                required
                invalid={{
                  isInvalid: selectOptionsState.invalid,
                  message: selectOptionsState.error?.message,
                }}
              >
                <div className="flex flex-grow flex-col gap-4">
                  {selectOptionsFields.map((item, index) => {
                    return (
                      <SelectFieldOptionCard
                        form={form}
                        item={item}
                        key={item.id}
                        name={`data.options.${index}`}
                        disabled={loading}
                        remove={() => {
                          removeSelectOption(index);
                          void form.trigger("data.options");
                        }}
                      />
                    );
                  })}
                </div>
              </Sortable>
            )}
          </div>
          <SaveButton form={form} />
        </form>
      </div>
    </Form>
  );
};
