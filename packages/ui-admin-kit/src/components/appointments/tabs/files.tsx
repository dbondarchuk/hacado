"use client";

import { assetsApi } from "@hacado/api-sdk/admin/assets";
import { useI18n } from "@hacado/i18n/client";
import { AssetEntity } from "@hacado/types/assets";
import { Appointment } from "@hacado/types/booking";
import { AssetFileCard } from "@hacado/ui-admin/asset-file-card";
import { useAuth } from "@hacado/ui-admin/context";
import { MobileRowCard } from "@hacado/ui-admin/data-table";
import { Button } from "@hacado/ui/button";
import { DndFileInput } from "@hacado/ui/dnd-file-input";
import { useUploadFile } from "@hacado/ui/hooks";
import { toast, toastPromise } from "@hacado/ui/sonner";
import { Spinner } from "@hacado/ui/spinner";
import { mimeTypeToExtension } from "@hacado/utils/assets";
import { canUpdateAppointment } from "@hacado/utils/permissions";
import { FileIcon } from "lucide-react";
import { useRouter } from "next/navigation";
import { useCallback, useState } from "react";
import { DefaultExtensionType, defaultStyles } from "react-file-icon";
import { TabEmptyState } from "../../page/tab-empty-state";

type AppointmentFilesProps = {
  appointment: Appointment;
};

export const AppointmentFiles = ({ appointment }: AppointmentFilesProps) => {
  const t = useI18n("admin");
  const router = useRouter();
  const { user } = useAuth();
  const canUpdate = canUpdateAppointment(user, appointment.memberId);

  const [loading, setLoading] = useState(false);

  const onRemoveAppointmentFile = useCallback(
    async (fileId: string) => {
      if (!canUpdate) return;

      try {
        setLoading(true);
        await toastPromise(assetsApi.deleteAsset(fileId), {
          success: t("appointments.view.changesSaved"),
          error: t("appointments.view.requestError"),
        });

        const fileIndex =
          appointment.files?.findIndex((file) => file._id === fileId) ?? -1;

        if (fileIndex >= 0) {
          appointment.files?.splice(fileIndex, 1);
        }

        router.refresh();
      } catch (error: any) {
        console.error(error);
      } finally {
        setLoading(false);
      }
    },
    [appointment, canUpdate, router, t],
  );

  const onAssetAdded = (asset: AssetEntity) => {
    if (!appointment.files) {
      appointment.files = [];
    }

    appointment.files.push(asset);
    router.refresh();
  };

  const [filesToUpload, setFilesToUpload] = useState<File[]>([]);
  const { isUploading, progress, uploadFile, uploadingFiles } = useUploadFile({
    appointmentId: appointment._id,
    onFileUploaded: (file) => {
      onAssetAdded(file);
    },
    onUploadError: (_, error, errorCode) => {
      if (errorCode === "asset_total_size_limit_reached") {
        toast.error(t("assets.toasts.assetTotalSizeLimitReached"));
      }
    },
  });

  const onClickUpload = useCallback(async () => {
    if (!filesToUpload?.length) return;

    await uploadFile(filesToUpload.map((file) => ({ file })));

    setFilesToUpload([]);
  }, [filesToUpload, uploadFile]);

  const files = appointment.files ?? [];
  const hasFiles = files.length > 0 || uploadingFiles.length > 0;
  const uploader = canUpdate ? (
    <div
      className={
        hasFiles
          ? "flex w-full flex-col gap-2"
          : "flex w-full max-w-md flex-col gap-2"
      }
    >
      <DndFileInput
        name="files"
        disabled={loading}
        maxFiles={10}
        value={filesToUpload}
        onChange={setFilesToUpload}
      />
      <Button
        variant="default"
        className="w-full"
        onClick={onClickUpload}
        disabled={loading || isUploading || !filesToUpload?.length}
      >
        {t("appointments.view.upload")}
      </Button>
    </div>
  ) : null;

  if (!hasFiles) {
    return (
      <TabEmptyState
        title={t("appointments.view.noFiles")}
        description={t("appointments.view.noFilesDescription")}
        action={uploader}
      />
    );
  }

  return (
    <div className="flex flex-col gap-3">
      {uploader}
      {uploadingFiles.length > 0 ? (
        <MobileRowCard
          title={t("appointments.view.upload")}
          status={
            <span className="text-sm tabular-nums text-muted-foreground">
              {progress}%
            </span>
          }
        >
          <div className="relative flex flex-wrap gap-3">
            {uploadingFiles.map((file) =>
              file.type.startsWith("image/") ? (
                <div className="relative size-20" key={file.name}>
                  <img
                    src={URL.createObjectURL(file)}
                    alt={file.name}
                    className="size-full object-contain"
                  />
                </div>
              ) : (
                <div
                  className="flex max-w-28 flex-col items-center gap-2 text-sm"
                  key={file.name}
                >
                  <div className="max-w-10">
                    <FileIcon
                      extension={file.name.substring(
                        file.name.lastIndexOf(".") + 1,
                      )}
                      {...defaultStyles[
                        mimeTypeToExtension(file.type) as DefaultExtensionType
                      ]}
                    />
                  </div>
                  <span className="truncate text-center">{file.name}</span>
                </div>
              ),
            )}
            <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-background/50">
              <Spinner className="size-5" />
              <span className="text-sm">{progress}%</span>
            </div>
          </div>
        </MobileRowCard>
      ) : null}
      {files.map((file) => (
        <AssetFileCard
          key={file._id}
          asset={file}
          deleteDisabled={loading}
          onDelete={
            canUpdate ? () => onRemoveAppointmentFile(file._id) : undefined
          }
        />
      ))}
    </div>
  );
};
