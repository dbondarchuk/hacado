"use client";

import { assetsApi } from "@hacado/api-sdk/admin/assets";
import { useI18n } from "@hacado/i18n/client";
import { AssetEntity } from "@hacado/types/assets";
import { Appointment } from "@hacado/types/booking";
import { useAuth } from "@hacado/ui-admin/context";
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
  Carousel,
  CarouselApi,
  CarouselContent,
  CarouselItem,
  CarouselNext,
  CarouselPrevious,
} from "@hacado/ui/carousel";
import { Dialog, DialogContent } from "@hacado/ui/dialog";
import { DndFileInput } from "@hacado/ui/dnd-file-input";
import { useUploadFile } from "@hacado/ui/hooks";
import { toast, toastPromise } from "@hacado/ui/sonner";
import { Spinner } from "@hacado/ui/spinner";
import { mimeTypeToExtension } from "@hacado/utils/assets";
import { buildPublicAssetSrcSet } from "@hacado/utils/file";
import { canUpdateAppointment } from "@hacado/utils/permissions";
import { FileIcon, Trash } from "lucide-react";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useState } from "react";
import { DefaultExtensionType, defaultStyles } from "react-file-icon";
import { TabEmptyState } from "../../page/tab-empty-state";

type AppointmentFilesProps = {
  appointment: Appointment;
};

const AppointmentFileThumb = ({
  file,
  onClick,
}: {
  file: AssetEntity;
  onClick: () => void;
}) => {
  const src = `/assets/${file.filename}`;
  const srcSet = useMemo(() => buildPublicAssetSrcSet(src), [src]);

  return (
    <div className="relative w-20 h-20">
      <img
        src={src}
        srcSet={srcSet}
        sizes={srcSet ? "80px" : undefined}
        alt={file.description || file.filename}
        decoding="async"
        className="cursor-pointer object-cover w-full h-full"
        onClick={onClick}
      />
    </div>
  );
};

const AppointmentFileGalleryImage = ({ file }: { file: AssetEntity }) => {
  const src = `/assets/${file.filename}`;
  const srcSet = useMemo(() => buildPublicAssetSrcSet(src), [src]);

  return (
    <img
      src={src}
      srcSet={srcSet}
      sizes={srcSet ? "min(80vw, 800px)" : undefined}
      width={800}
      height={800}
      decoding="async"
      className="object-contain"
      alt={file.description || file.filename}
    />
  );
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
    [appointment, canUpdate, router, setLoading, t],
  );

  const galleryItems =
    appointment.files?.filter((file) => file.mimeType?.startsWith("image/")) ||
    [];

  const [galleryOpen, setGalleryOpen] = useState(false);
  const [selectedFile, setSelectedFile] = useState<string | undefined>();
  const [api, setApi] = useState<CarouselApi>();

  const onFileClick = (fileId: string) => {
    setSelectedFile(fileId);
    setGalleryOpen(true);
  };

  useEffect(() => {
    if (!api || !selectedFile || !galleryOpen) return;

    const index = galleryItems.findIndex((item) => item._id === selectedFile);
    if (index < 0) return;

    api.scrollTo(index, true);
  }, [api, selectedFile, galleryOpen]);

  const onGalleryOpenChange = (open: boolean) => {
    if (!open) setSelectedFile(undefined);
    setGalleryOpen(open);
  };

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
    <div className="flex flex-col gap-2 @container/files">
      {uploader}
      <div className="grid grid-cols-1 @md/files:grid-cols-2 @lg/files:grid-cols-3 @xl/files:grid-cols-4 gap-2">
        {uploadingFiles.length > 0 && (
          <div className="w-full relative flex justify-center">
            {uploadingFiles.map((file) =>
              file.type.startsWith("image/") ? (
                <div className="relative w-20 h-20" key={file.name}>
                  <img
                    src={URL.createObjectURL(file)}
                    alt={file.name}
                    className="w-full object-contain h-full"
                  />
                </div>
              ) : (
                <div
                  className="flex flex-col gap-2 text-base justify-center"
                  key={file.name}
                >
                  <div className="max-w-10 flex self-center">
                    <FileIcon
                      extension={file.name.substring(
                        file.name.lastIndexOf(".") + 1,
                      )}
                      {...defaultStyles[
                        mimeTypeToExtension(file.type) as DefaultExtensionType
                      ]}
                    />
                  </div>
                  <div className="text-muted-foreground text-center">
                    {file.name}
                  </div>
                </div>
              ),
            )}
            <div className="absolute top-0 bottom-0 right-0 left-0 bg-background/50 flex items-center flex-col gap-2 justify-center">
              <Spinner className="w-5 h-5" />
              <span className="text-base">{progress}%</span>
            </div>
          </div>
        )}
        {files.map((file) => (
          <div className="w-full relative flex justify-center" key={file._id}>
            {canUpdate ? (
              <AlertDialog>
                <AlertDialogTrigger asChild>
                  <Button
                    disabled={loading}
                    variant="ghost"
                    className="absolute -right-1 -top-1 text-destructive hover:bg-destructive hover:text-destructive-foreground z-[3]"
                    size="icon"
                    type="button"
                    title={t("appointments.view.removeAppointmentFile")}
                  >
                    <Trash size={16} />
                  </Button>
                </AlertDialogTrigger>
                <AlertDialogContent>
                  <AlertDialogHeader>
                    <AlertDialogTitle>
                      {t("appointments.view.confirmTitle")}
                    </AlertDialogTitle>
                    <AlertDialogDescription>
                      {t("appointments.view.confirmRemoveFile")}
                    </AlertDialogDescription>
                  </AlertDialogHeader>
                  <AlertDialogFooter>
                    <AlertDialogCancel>
                      {t("appointments.view.cancel")}
                    </AlertDialogCancel>
                    <AlertDialogAction variant="destructive" asChild>
                      <Button onClick={() => onRemoveAppointmentFile(file._id)}>
                        {t("appointments.view.delete")}
                      </Button>
                    </AlertDialogAction>
                  </AlertDialogFooter>
                </AlertDialogContent>
              </AlertDialog>
            ) : null}
            {file.mimeType?.startsWith("image/") ? (
              <AppointmentFileThumb
                file={file}
                onClick={() => onFileClick(file._id)}
              />
            ) : (
              <a
                className="flex flex-col gap-2 text-base justify-center"
                href={`/assets/${file.filename}`}
                target="_blank"
              >
                <div className="max-w-10 flex self-center">
                  <FileIcon
                    extension={file.filename?.substring(
                      file.filename.lastIndexOf(".") + 1,
                    )}
                    {...defaultStyles[
                      mimeTypeToExtension(file.mimeType) as DefaultExtensionType
                    ]}
                  />
                </div>
                <div className="text-muted-foreground text-center">
                  {file.filename.substring(file.filename.lastIndexOf("/") + 1)}
                </div>
              </a>
            )}
          </div>
        ))}
        <Dialog open={galleryOpen} onOpenChange={onGalleryOpenChange} modal>
          <DialogContent
            className="sm:max-w-[80%] flex flex-col max-h-lvh bg-transparent p-0 shadow-none border-0"
            overlayVariant="blur"
            closeClassName="bg-background"
          >
            <Carousel className="w-full" setApi={setApi}>
              <CarouselContent>
                {galleryItems.map((file, index) => (
                  <CarouselItem key={`${file._id}-${index}`}>
                    <div className="flex flex-col gap-2 justify-center h-full max-h-lvh">
                      <div className="w-full flex justify-center max-h-[80%]">
                        <AppointmentFileGalleryImage file={file} />
                      </div>
                      <div className="text-background text-center">
                        {file.description || " "}
                      </div>
                    </div>
                  </CarouselItem>
                ))}
              </CarouselContent>
              <CarouselPrevious className="left-0" />
              <CarouselNext className="right-0" />
            </Carousel>
          </DialogContent>
        </Dialog>
      </div>
    </div>
  );
};
