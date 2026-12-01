"use client";

import { Asset } from "@hacado/types/assets";
import { useInView } from "react-intersection-observer";

import { AssetsTableAction } from "@/components/admin/assets/table/table-action";
import { assetsApi } from "@hacado/api-sdk/admin/assets";
import { useI18n } from "@hacado/i18n/client";
import { TabEmptyState } from "@hacado/ui-admin-kit/page";
import {
  AssetFileCard,
  AssetFileCardSkeleton,
} from "@hacado/ui-admin/asset-file-card";
import { useAuth } from "@hacado/ui-admin/context";
import {
  TableToolbarActionLabel,
  useSelectedRowsStore,
} from "@hacado/ui-admin/data-table";
import { Button } from "@hacado/ui/button";
import { DndFileInput } from "@hacado/ui/dnd-file-input";
import { useUploadFile } from "@hacado/ui/hooks";
import { Progress } from "@hacado/ui/progress";
import {
  ResponsiveDialog as Dialog,
  ResponsiveDialogClose as DialogClose,
  ResponsiveDialogContent as DialogContent,
  ResponsiveDialogDescription as DialogDescription,
  ResponsiveDialogFooter as DialogFooter,
  ResponsiveDialogHeader as DialogHeader,
  ResponsiveDialogTitle as DialogTitle,
  ResponsiveDialogTrigger as DialogTrigger,
} from "@hacado/ui/responsive-dialog";
import { toast, toastPromise } from "@hacado/ui/sonner";
import { Spinner } from "@hacado/ui/spinner";
import { Textarea } from "@hacado/ui/textarea";
import { hasPermission } from "@hacado/utils/permissions";
import { Upload } from "lucide-react";
import { useRouter } from "next/navigation";
import React, { useCallback } from "react";

const AssetItem: React.FC<{
  asset: Asset;
  allowSelect?: boolean;
  allowDelete?: boolean;
  onDeleted?: (assetId: string) => void;
}> = ({ asset, allowSelect = true, allowDelete = false, onDeleted }) => {
  const t = useI18n("admin");
  const { rowSelection, setRowSelection } = useSelectedRowsStore();
  const [deleting, setDeleting] = React.useState(false);

  const setSelected = React.useCallback(
    (value: boolean) => {
      if (!allowSelect) return;

      const index = rowSelection.findIndex(
        (row: Asset) => row._id === asset._id,
      );

      const newRows = [...rowSelection];

      if (value && index < 0) {
        newRows.push(asset);
      } else if (!value && index >= 0) {
        newRows.splice(index, 1);
      } else {
        return;
      }

      setRowSelection(newRows);
    },
    [allowSelect, rowSelection, setRowSelection, asset],
  );

  const isSelected = !!rowSelection.find((row: Asset) => row._id === asset._id);

  const onDelete = React.useCallback(async () => {
    if (!allowDelete || deleting) return;

    try {
      setDeleting(true);
      await toastPromise(assetsApi.deleteAsset(asset._id), {
        success: t("assets.table.delete.success"),
        error: t("assets.table.delete.error"),
      });

      setRowSelection(
        rowSelection.filter((row: Asset) => row._id !== asset._id),
      );

      onDeleted?.(asset._id);
    } catch (error) {
      console.error(error);
    } finally {
      setDeleting(false);
    }
  }, [
    allowDelete,
    asset._id,
    deleting,
    onDeleted,
    rowSelection,
    setRowSelection,
    t,
  ]);

  return (
    <AssetFileCard
      asset={asset}
      selected={isSelected}
      onSelectedChange={allowSelect ? setSelected : undefined}
      onDelete={allowDelete ? onDelete : undefined}
      deleteDisabled={deleting}
    />
  );
};

const Loaders = () => (
  <>
    <AssetFileCardSkeleton />
    <AssetFileCardSkeleton />
    <AssetFileCardSkeleton />
  </>
);

export const CustomerFilesTableAction: React.FC<{
  actions?: React.ReactNode;
}> = ({ actions }) => {
  const router = useRouter();
  const { user } = useAuth();
  const canUpdate = hasPermission(user, "customer", "update");
  const onDelete = useCallback(() => {
    router.replace(`?key=${new Date().getTime()}`);
  }, [router]);

  return (
    <AssetsTableAction
      onDelete={onDelete}
      allowDelete={canUpdate}
      actions={actions}
    />
  );
};

export const CustomerFileUpload: React.FC<{
  customerId: string;
}> = ({ customerId }) => {
  const t = useI18n("admin");
  const [open, setOpen] = React.useState(false);
  const router = useRouter();
  const onUpload = () => {
    setDescription(undefined);
    setDisabled(false);
    setOpen(false);
    router.replace(`?key=${new Date().getTime()}`);
  };

  const [description, setDescription] = React.useState<string>();
  const [filesToUpload, setFilesToUpload] = React.useState<File[]>([]);
  const [disabled, setDisabled] = React.useState(false);
  const { isUploading, progress, uploadFile } = useUploadFile({
    onUploadComplete: () => {
      onUpload();
    },
    onUploadError: (_, error, errorCode) => {
      if (errorCode === "asset_total_size_limit_reached") {
        toast.error(t("assets.toasts.assetTotalSizeLimitReached"));
      }

      setDisabled(false);
    },
    customerId,
  });

  const onSubmit = async () => {
    if (!filesToUpload?.length) return;

    setDisabled(true);

    await uploadFile(filesToUpload.map((file) => ({ file, description })));
    setFilesToUpload([]);
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button
          variant="default"
          size="sm"
          aria-label={t("common.buttons.addNew")}
        >
          <Upload />
          <TableToolbarActionLabel>
            {t("common.buttons.addNew")}
          </TableToolbarActionLabel>
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{t("customers.uploadFiles.title")}</DialogTitle>
          <DialogDescription>
            {t("customers.uploadFiles.description")}
          </DialogDescription>
        </DialogHeader>

        <div className="w-full flex flex-col gap-2 relative">
          <DndFileInput
            value={filesToUpload}
            onChange={setFilesToUpload}
            disabled={disabled}
            maxFiles={10}
          />
          <Textarea
            className="w-full"
            autoResize
            placeholder={t("customers.uploadFiles.descriptionPlaceholder")}
            value={description ?? ""}
            onChange={(e) => setDescription(e.currentTarget.value)}
          />
          {isUploading && (
            <>
              <div className="absolute top-0 left-0 right-0 bottom-0 flex justify-center items-center bg-white opacity-50">
                <div role="status">
                  <Spinner className="w-10 h-10" />
                  <span className="sr-only">Please wait...</span>
                </div>
              </div>
              <Progress value={progress} />
            </>
          )}
        </div>
        <DialogFooter>
          <DialogClose asChild>
            <Button variant="secondary" disabled={disabled}>
              {t("common.buttons.close")}
            </Button>
          </DialogClose>
          <Button
            variant="default"
            disabled={disabled || !filesToUpload?.length || isUploading}
            onClick={onSubmit}
          >
            {t("customers.uploadFiles.upload")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};

const toLoad = 24; // divisible by 1, 2, 3

export const CustomerFiles: React.FC<{
  customerId: string;
  search: string | null;
}> = ({ customerId, search }) => {
  const t = useI18n("admin");
  const [assets, setAssets] = React.useState<Asset[]>([]);
  const [page, setPage] = React.useState(1);
  const [loading, setLoading] = React.useState(false);
  const [hasMore, setHasMore] = React.useState(true);
  const [initialLoad, setInitialLoad] = React.useState(true);
  const { user } = useAuth();
  const canUpdate = hasPermission(user, "customer", "update");
  const { ref, inView } = useInView({
    threshold: 0.5,
  });

  const loadAssets = React.useCallback(
    async (page: number) => {
      const result = await assetsApi.getAssets({
        customerId: [customerId],
        search,
        page,
        limit: toLoad,
      });

      return {
        items: result.items,
        hasMore: page * toLoad < result.total,
      };
    },
    [customerId, search],
  );

  React.useEffect(() => {
    setPage(1);
    setHasMore(true);
    setInitialLoad(false);
    setAssets([]);
  }, [customerId, search]);

  React.useEffect(() => {
    const loadItems = async () => {
      if (!hasMore && !initialLoad) return;

      setLoading(true);
      try {
        const result = await loadAssets(page);

        if (page === 1) {
          setAssets(result.items);
        } else {
          setAssets((prev) => [...prev, ...result.items]);
        }

        setHasMore(result.hasMore);
        setInitialLoad(false);
      } catch (error) {
        console.error("Failed to fetch items:", error);
        toast.error("There was a problem with your request.");
      } finally {
        setLoading(false);
      }
    };

    loadItems();
  }, [page, loadAssets, initialLoad, hasMore]);

  React.useEffect(() => {
    if (inView && !loading && hasMore) {
      setPage((prev) => prev + 1);
    }
  }, [inView, loading, hasMore]);

  const onDeleted = React.useCallback((assetId: string) => {
    setAssets((prev) => prev.filter((asset) => asset._id !== assetId));
  }, []);

  if (!loading && !hasMore && assets.length === 0) {
    return (
      <TabEmptyState
        title={t("customers.noFiles")}
        description={t("customers.noFilesDescription")}
      />
    );
  }

  return (
    <div className="flex w-full flex-col gap-2">
      {loading && page === 1 && <Loaders />}
      {assets?.map((asset) => (
        <AssetItem
          asset={asset}
          key={asset._id}
          allowSelect={canUpdate}
          allowDelete={canUpdate}
          onDeleted={onDeleted}
        />
      ))}
      {hasMore && !loading && <div ref={ref} className="h-1" />}
      {loading && page > 1 && <Loaders />}
    </div>
  );
};
