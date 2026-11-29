"use client";

import { ResourcesCard } from "@/components/admin/resource/resources-card";
import { useI18n } from "@hacado/i18n/client";
import {
  colors as colorOverrides,
  ColorOverrideSchema,
  colorsLabels,
} from "@hacado/types/configuration/styling";
import { ColorPickerInput } from "@hacado/ui-admin/color-picker-input";
import { FontLibraryCombobox } from "@hacado/ui-admin/font-library-combobox";
import { NonSortable } from "@hacado/ui-admin/non-sortable";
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
import {
  FormControl,
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
  FormLabelWithRequiredIndicator,
  FormMessage,
} from "@hacado/ui/form";
import { Trash } from "lucide-react";
import React from "react";
import { useFieldArray, UseFormReturn } from "react-hook-form";
import { SiteSettingsFormValues } from "../site-settings-schema";

export const StylingTab: React.FC<{
  form: UseFormReturn<SiteSettingsFormValues>;
  loading: boolean;
}> = ({ form, loading }) => {
  const t = useI18n("admin");
  const {
    fields: colors,
    append: appendColor,
    remove: removeColor,
  } = useFieldArray({
    control: form.control,
    name: "styling.colors",
    keyName: "fields_id",
  });

  const colorsIds = React.useMemo(
    () => colors.map((c) => (c as ColorOverrideSchema).type),
    [colors],
  );

  const addNewColor = () => {
    appendColor({
      value: "",
    } as Partial<ColorOverrideSchema> as ColorOverrideSchema);
  };

  return (
    <div className="scroll-mt-24">
      <div className="flex flex-col gap-4">
        <Card>
          <CardHeader className="border-b">
            <CardTitle variant="section">Fonts</CardTitle>
          </CardHeader>
          <CardContent className="pt-6">
            <div className="gap-2 flex flex-col md:grid md:grid-cols-3 md:gap-4">
              <FormField
                control={form.control}
                name="styling.fonts.primary"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>
                      {t("appearance.styling.form.primaryFont")}
                    </FormLabel>
                    <FormControl>
                      <FontLibraryCombobox
                        allowClear
                        disabled={loading}
                        className="flex w-full font-normal text-lg"
                        value={field.value}
                        onValueChange={(value) => field.onChange(value)}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="styling.fonts.secondary"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>
                      {t("appearance.styling.form.secondaryFont")}
                    </FormLabel>
                    <FormControl>
                      <FontLibraryCombobox
                        allowClear
                        disabled={loading}
                        className="flex w-full font-normal text-lg"
                        value={field.value}
                        onValueChange={(value) => field.onChange(value)}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="styling.fonts.tertiary"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>
                      {t("appearance.styling.form.tertiaryFont")}
                    </FormLabel>
                    <FormControl>
                      <FontLibraryCombobox
                        allowClear
                        disabled={loading}
                        className="flex w-full font-normal text-lg"
                        value={field.value}
                        onValueChange={(value) => field.onChange(value)}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>
          </CardContent>
        </Card>

        <NonSortable
          title={t("appearance.styling.form.colorOverrides")}
          ids={colorsIds}
          onAdd={addNewColor}
        >
          <div className="flex flex-grow flex-col gap-4">
            {colors.map((color, index) => {
              const rowType = form.watch(`styling.colors.${index}.type` as any);
              const allColors = (form.watch("styling.colors" as any) ||
                []) as ColorOverrideSchema[];

              const hasMultipleTypes =
                allColors.filter((c) => c.type === rowType).length > 1;

              return (
                <Card key={(color as any).fields_id}>
                  <CardHeader className="justify-between relative flex flex-row items-center border-b px-3 py-3 w-full">
                    <div
                      className={cn(
                        "flex flex-col",
                        cardSectionTitleClassName,
                        (!rowType || hasMultipleTypes) && "text-destructive",
                      )}
                    >
                      {(colorsLabels as any)[rowType] ||
                        t("appearance.styling.form.invalidField")}
                      {hasMultipleTypes && (
                        <span>
                          {t("appearance.styling.form.duplicateType")}
                        </span>
                      )}
                    </div>
                    <div className="flex flex-row gap-2">
                      <AlertDialog>
                        <AlertDialogTrigger asChild>
                          <Button
                            disabled={loading}
                            variant="ghost-destructive"
                            size="icon"
                            type="button"
                            title={t("appearance.styling.form.remove")}
                          >
                            <Trash />
                          </Button>
                        </AlertDialogTrigger>
                        <AlertDialogContent>
                          <AlertDialogHeader>
                            <AlertDialogTitle>
                              {t("appearance.styling.form.deleteConfirmTitle")}
                            </AlertDialogTitle>
                            <AlertDialogDescription>
                              {t(
                                "appearance.styling.form.deleteConfirmDescription",
                              )}
                            </AlertDialogDescription>
                          </AlertDialogHeader>
                          <AlertDialogFooter>
                            <AlertDialogCancel>
                              {t("appearance.styling.form.cancel")}
                            </AlertDialogCancel>
                            <AlertDialogAction asChild variant="destructive">
                              <Button onClick={() => removeColor(index)}>
                                {t("appearance.styling.form.delete")}
                              </Button>
                            </AlertDialogAction>
                          </AlertDialogFooter>
                        </AlertDialogContent>
                      </AlertDialog>
                    </div>
                  </CardHeader>
                  <CardContent className="px-3 pb-6 pt-3 text-left relative grid md:grid-cols-2 gap-4">
                    <FormField
                      control={form.control}
                      name={`styling.colors.${index}.type` as any}
                      render={({ field }) => (
                        <FormItem>
                          <FormLabelWithRequiredIndicator required>
                            {t("appearance.styling.form.type")}
                          </FormLabelWithRequiredIndicator>
                          <FormControl>
                            <Combobox
                              disabled={loading}
                              className="flex w-full font-normal text-lg"
                              values={colorOverrides.map((c) => ({
                                value: c,
                                label: t(`appearance.styling.colors.${c}`),
                              }))}
                              searchLabel={t(
                                "appearance.styling.form.selectColorOverrideType",
                              )}
                              value={field.value}
                              onItemSelect={field.onChange}
                            />
                          </FormControl>
                          <FormDescription>
                            {t("appearance.styling.form.typeDescription")}
                          </FormDescription>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                    <FormField
                      control={form.control}
                      name={`styling.colors.${index}.value` as any}
                      render={({ field }) => (
                        <FormItem>
                          <FormLabelWithRequiredIndicator required>
                            {t("appearance.styling.form.color")}
                          </FormLabelWithRequiredIndicator>
                          <FormControl>
                            <ColorPickerInput
                              disabled={loading}
                              placeholder="#ffffff"
                              {...field}
                            />
                          </FormControl>
                          <FormDescription>
                            {t("appearance.styling.form.colorTooltip")}
                          </FormDescription>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                  </CardContent>
                </Card>
              );
            })}
          </div>
        </NonSortable>

        <ResourcesCard
          type="css"
          form={form}
          name={"styling.css" as any}
          title={t("appearance.styling.form.additionalCss")}
          loading={loading}
        />
      </div>
    </div>
  );
};
