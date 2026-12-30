"use client";

import { appsApi } from "@hacado/api-sdk/admin/apps";
import { AdminApiError } from "@hacado/api-sdk/admin/utils";
import { useI18n } from "@hacado/i18n/client";
import { TableToolbarActionLabel } from "@hacado/ui-admin/data-table";
import { AlertModal } from "@hacado/ui/alert-modal";
import { Button } from "@hacado/ui/button";
import { toast, toastPromise } from "@hacado/ui/sonner";
import { Plus } from "lucide-react";
import React from "react";
import { useGoogleListPage } from "../components/use-google-page";
import type { GbpMediaItem } from "../models";
import {
  GoogleBusinessProfileAdminKeys,
  GoogleBusinessProfileAdminNamespace,
  googleBusinessProfileAdminNamespace,
} from "../translations/types";
import { GoogleBusinessProfilePhotoDialog } from "./photo-dialog";
import { GoogleBusinessProfilePhotosList } from "./photos-list";

export const GoogleBusinessProfilePhotosPanel: React.FC<{
  appId: string;
}> = ({ appId }) => {
  const t = useI18n<
    GoogleBusinessProfileAdminNamespace,
    GoogleBusinessProfileAdminKeys
  >(googleBusinessProfileAdminNamespace);

  const onError = React.useCallback(
    (error: unknown) => {
      toast.error(
        error instanceof AdminApiError && error.status === 401
          ? t("toast.reconnect_required")
          : t("toast.request_error"),
      );
    },
    [t],
  );

  const list = useGoogleListPage<GbpMediaItem>({
    appId,
    route: "media",
    onError,
  });

  const [dialogOpen, setDialogOpen] = React.useState(false);
  const [deleting, setDeleting] = React.useState<GbpMediaItem | undefined>();
  const [busy, setBusy] = React.useState(false);

  const deletePhoto = async () => {
    if (!deleting) return;

    setBusy(true);
    try {
      await toastPromise(
        appsApi.callAdminApp(appId, "media-delete", {
          method: "POST",
          data: { name: deleting.name },
        }),
        {
          success: t("toast.changes_saved"),
          error: t("toast.request_error"),
        },
      );

      setDeleting(undefined);
      await list.reload();
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center justify-between gap-3">
        <p className="min-w-0 text-xs text-muted-foreground">
          {t("form.photos.hint")}
        </p>
        <Button
          type="button"
          size="sm"
          className="shrink-0"
          onClick={() => setDialogOpen(true)}
        >
          <Plus size={16} />
          <TableToolbarActionLabel>
            {t("form.photos.add")}
          </TableToolbarActionLabel>
        </Button>
      </div>
      <GoogleBusinessProfilePhotosList
        photos={list.items}
        loading={list.loading}
        page={list.page}
        hasPrevious={list.hasPrevious}
        hasNext={list.hasNext}
        onPrevious={() => void list.goPrevious()}
        onNext={() => void list.goNext()}
        onCreate={() => setDialogOpen(true)}
        onDelete={setDeleting}
      />
      <GoogleBusinessProfilePhotoDialog
        appId={appId}
        open={dialogOpen}
        onOpenChange={setDialogOpen}
        onSaved={() => void list.reset()}
      />
      <AlertModal
        isOpen={!!deleting}
        onClose={() => setDeleting(undefined)}
        onConfirm={() => void deletePhoto()}
        loading={busy}
        title={t("form.photos.delete")}
        description={t("form.photos.deleteConfirm")}
      />
    </div>
  );
};
