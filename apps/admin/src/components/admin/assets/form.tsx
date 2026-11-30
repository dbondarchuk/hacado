"use client";

import { assetsApi } from "@hacado/api-sdk/admin/assets";
import { AdminApiError } from "@hacado/api-sdk/admin/utils";
import { useI18n } from "@hacado/i18n/client";
import { SaveButton } from "@hacado/ui-admin/save-button";
import { SwitchCardFormItem } from "@hacado/ui-admin/switch-card-form-item";
import { DndFileInput } from "@hacado/ui/dnd-file-input";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormLabelWithRequiredIndicator,
  FormMessage,
} from "@hacado/ui/form";
import { toast } from "@hacado/ui/sonner";
import { Textarea } from "@hacado/ui/textarea";
import { zodResolver } from "@hookform/resolvers/zod";
import { useRouter } from "next/navigation";
import React from "react";
import { useForm } from "react-hook-form";
import * as z from "zod";

export const AssetForm: React.FC = () => {
  const [loading, setLoading] = React.useState(false);
  const router = useRouter();
  const t = useI18n("admin");

  const formSchema = z.object({
    file: z.instanceof(File, { message: "assets.fileRequired" }),
    description: z.string().optional(),
    isPrivate: z.boolean().optional(),
  });

  type FileFormValues = z.infer<typeof formSchema>;

  const form = useForm<FileFormValues>({
    resolver: zodResolver(formSchema),
    mode: "all",
    reValidateMode: "onChange",
    defaultValues: {
      isPrivate: false,
    },
  });

  const onSubmit = async (data: FileFormValues) => {
    try {
      setLoading(true);

      await assetsApi.createAsset(data.file, {
        description: data.description,
        isPrivate: data.isPrivate,
      });

      toast.success(t("assets.toasts.changesSaved"));

      router.push(`/dashboard/assets`);
    } catch (error: unknown) {
      if (error instanceof AdminApiError && error.status === 402) {
        try {
          const body = await error.response.json();
          if (body?.code === "asset_total_size_limit_reached") {
            toast.error(t("assets.toasts.assetTotalSizeLimitReached"));
            return;
          }
        } catch {
          // ignore
        }
      }

      toast.error(t("common.toasts.error"));
      console.error(error);
    } finally {
      setLoading(false);
    }
  };

  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(onSubmit)} className="w-full space-y-8">
        <FormField
          control={form.control}
          name="file"
          render={({ field }) => (
            <FormItem>
              <FormLabelWithRequiredIndicator required>
                {t("assets.form.asset")}
              </FormLabelWithRequiredIndicator>
              <FormControl>
                <DndFileInput
                  disabled={loading}
                  value={field.value ? [field.value] : []}
                  onChange={(value) => {
                    field.onChange(value?.[0]);
                    field.onBlur();
                  }}
                />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
        <div className="gap-2 flex flex-col md:grid md:grid-cols-2 md:gap-4">
          {/* <FormField
            control={form.control}
            name="filename"
            render={({ field }) => (
              <FormItem>
                <FormLabel>{t("assets.form.fileName")}</FormLabel>
                <FormControl>
                  <Input
                    disabled={loading}
                    placeholder={t("assets.form.fileNamePlaceholder")}
                    {...field}
                  />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          /> */}
          <FormField
            control={form.control}
            name="description"
            render={({ field }) => (
              <FormItem>
                <FormLabel>{t("assets.form.description")}</FormLabel>
                <FormControl>
                  <Textarea
                    autoResize
                    disabled={loading}
                    placeholder={t("assets.form.descriptionPlaceholder")}
                    {...field}
                  />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
          <FormField
            control={form.control}
            name="isPrivate"
            render={({ field }) => (
              <SwitchCardFormItem
                className="md:col-span-2"
                label={t("assets.form.isPrivate")}
                description={t("assets.form.isPrivateDescription")}
                checked={!!field.value}
                disabled={loading}
                onCheckedChange={(checked) => {
                  field.onChange(checked);
                  field.onBlur();
                }}
              />
            )}
          />
        </div>
        <SaveButton form={form} />
      </form>
    </Form>
  );
};
