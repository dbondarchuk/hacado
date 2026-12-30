"use client";

import { appsApi } from "@hacado/api-sdk/admin/apps";
import { useI18n } from "@hacado/i18n/client";
import { AssetPreview } from "@hacado/ui-admin/asset-preview";
import { AssetSelectorInput } from "@hacado/ui-admin/asset-selector-input";
import { Button } from "@hacado/ui/button";
import { Label } from "@hacado/ui/label";
import {
  ResponsiveDialog as Dialog,
  ResponsiveDialogContent as DialogContent,
  ResponsiveDialogFooter as DialogFooter,
  ResponsiveDialogHeader as DialogHeader,
  ResponsiveDialogTitle as DialogTitle,
} from "@hacado/ui/responsive-dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@hacado/ui/select";
import { toastPromise } from "@hacado/ui/sonner";
import React from "react";
import type { GbpMediaCategory } from "../models";
import {
  GoogleBusinessProfileAdminKeys,
  GoogleBusinessProfileAdminNamespace,
  googleBusinessProfileAdminNamespace,
} from "../translations/types";

const CATEGORIES = [
  "ADDITIONAL",
  "COVER",
  "PROFILE",
  "EXTERIOR",
  "INTERIOR",
  "PRODUCT",
  "AT_WORK",
  "TEAMS",
] as const satisfies readonly GbpMediaCategory[];

export function GoogleBusinessProfilePhotoDialog({
  appId,
  open,
  onOpenChange,
  onSaved,
}: {
  appId: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSaved: () => Promise<void> | void;
}) {
  const t = useI18n<
    GoogleBusinessProfileAdminNamespace,
    GoogleBusinessProfileAdminKeys
  >(googleBusinessProfileAdminNamespace);

  const [assetPath, setAssetPath] = React.useState("");
  const [category, setCategory] =
    React.useState<GbpMediaCategory>("ADDITIONAL");

  const [busy, setBusy] = React.useState(false);

  React.useEffect(() => {
    if (!open) return;

    setAssetPath("");
    setCategory("ADDITIONAL");
  }, [open]);

  const save = async () => {
    if (!assetPath) return;

    setBusy(true);
    try {
      await toastPromise(
        appsApi.callAdminApp(appId, "media", {
          method: "POST",
          data: { assetPath, category },
        }),
        {
          success: t("toast.changes_saved"),
          error: t("toast.request_error"),
        },
      );

      onOpenChange(false);
      await onSaved();
    } finally {
      setBusy(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{t("form.photos.add")}</DialogTitle>
        </DialogHeader>
        <div className="flex flex-col gap-3">
          <p className="text-xs text-muted-foreground">
            {t("form.photos.hint")}
          </p>
          <div className="flex flex-col gap-2">
            <Label>{t("form.photos.category")}</Label>
            <Select
              value={category}
              onValueChange={(value) => setCategory(value as GbpMediaCategory)}
              disabled={busy}
            >
              <SelectTrigger>
                <SelectValue placeholder={t("form.photos.category")} />
              </SelectTrigger>
              <SelectContent>
                {CATEGORIES.map((item) => (
                  <SelectItem key={item} value={item}>
                    {t(`form.photos.categories.${item}`)}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="flex flex-col gap-3">
            <AssetSelectorInput
              value={assetPath}
              onChange={setAssetPath}
              accept="image/*"
              placeholder={t("form.photos.pick")}
              disabled={busy}
              onlyAssets
            />
            {assetPath ? (
              <>
                <AssetPreview size="md" src={assetPath} mimeType="image/jpeg" />
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="self-start"
                  disabled={busy}
                  onClick={() => setAssetPath("")}
                >
                  {t("form.photos.delete")}
                </Button>
              </>
            ) : null}
          </div>
        </div>
        <DialogFooter>
          <Button
            type="button"
            variant="outline"
            disabled={busy}
            onClick={() => onOpenChange(false)}
          >
            {t("form.cancel")}
          </Button>
          <Button
            type="button"
            disabled={busy || !assetPath}
            onClick={() => void save()}
          >
            {t("form.photos.add")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
