"use client";

import { assetsApi } from "@hacado/api-sdk/admin/assets";
import { useI18n } from "@hacado/i18n/client";
import { AssetEntity } from "@hacado/types/assets";
import { AssetPreview } from "@hacado/ui-admin/asset-preview";
import { SaveButton } from "@hacado/ui-admin/save-button";
import { Badge } from "@hacado/ui/badge";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@hacado/ui/form";
import { Input } from "@hacado/ui/input";
import { toastPromise } from "@hacado/ui/sonner";
import { Textarea } from "@hacado/ui/textarea";
import { isPublicAssetPath } from "@hacado/utils/file";
import { zodResolver } from "@hookform/resolvers/zod";
import { useRouter } from "next/navigation";
import React from "react";
import { useForm } from "react-hook-form";
import * as z from "zod";

const formSchema = z.object({
  description: z.string().optional(),
});

type FormValues = z.infer<typeof formSchema>;

export const AssetEditForm: React.FC<{ asset: AssetEntity }> = ({ asset }) => {
  const [loading, setLoading] = React.useState(false);
  const router = useRouter();
  const t = useI18n("admin");

  const form = useForm<FormValues>({
    resolver: zodResolver(formSchema),
    mode: "all",
    reValidateMode: "onChange",
    defaultValues: {
      description: asset.description,
    },
  });

  const onSubmit = async (data: FormValues) => {
    try {
      setLoading(true);

      await toastPromise(
        assetsApi.updateAsset(asset._id, {
          description: data.description,
        }),
        {
          success: t("assets.toasts.changesSaved"),
          error: t("common.toasts.error"),
        },
      );

      router.refresh();
    } catch (error: any) {
      console.error(error);
    } finally {
      setLoading(false);
    }
  };

  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(onSubmit)} className="w-full space-y-8">
        <div className="w-full flex items-center justify-center">
          <AssetPreview asset={asset} size="lg" />
        </div>
        <div className="gap-2 flex flex-col md:grid md:grid-cols-2 md:gap-4">
          <FormItem>
            <FormLabel>{t("assets.form.fileName")}</FormLabel>
            <Input
              disabled
              placeholder={t("assets.form.assetName")}
              value={asset.filename}
            />
          </FormItem>
          <FormItem>
            <FormLabel>{t("assets.form.visibility")}</FormLabel>
            <div>
              <Badge
                variant={
                  isPublicAssetPath(asset.filename) ? "secondary" : "outline"
                }
              >
                {isPublicAssetPath(asset.filename)
                  ? t("assets.form.visibilityPublic")
                  : t("assets.form.visibilityPrivate")}
              </Badge>
            </div>
          </FormItem>
          <FormField
            control={form.control}
            name="description"
            render={({ field }) => (
              <FormItem className="md:col-span-2">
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
        </div>
        <SaveButton form={form} />
      </form>
    </Form>
  );
};
