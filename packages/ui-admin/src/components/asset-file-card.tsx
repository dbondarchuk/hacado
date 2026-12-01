"use client";

import { useI18n } from "@hacado/i18n/client";
import { AssetEntity } from "@hacado/types/assets";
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
import { Badge } from "@hacado/ui/badge";
import { Button } from "@hacado/ui/button";
import { Checkbox } from "@hacado/ui/checkbox";
import { Skeleton } from "@hacado/ui/skeleton";
import { isPublicAssetPath } from "@hacado/utils/file";
import { Trash } from "lucide-react";
import { AssetPreview } from "./asset-preview";
import { MobileRowCard } from "./data-table";

export function AssetFileCard({
  asset,
  selected,
  onSelectedChange,
  onDelete,
  deleteDisabled,
}: {
  asset: AssetEntity;
  selected?: boolean;
  onSelectedChange?: (selected: boolean) => void;
  onDelete?: () => void | Promise<void>;
  deleteDisabled?: boolean;
}) {
  const t = useI18n("admin");
  const filename =
    asset.filename?.substring(asset.filename.lastIndexOf("/") + 1) ?? "—";

  const isPublic = isPublicAssetPath(asset.filename);
  const allowSelect = !!onSelectedChange;

  return (
    <MobileRowCard
      select={
        allowSelect ? (
          <Checkbox
            id={`asset-${asset._id}`}
            checked={!!selected}
            onCheckedChange={(value) => onSelectedChange?.(!!value)}
          />
        ) : undefined
      }
      title={filename}
      status={
        <Badge size="sm" variant={isPublic ? "secondary" : "outline"}>
          {isPublic
            ? t("assets.table.filters.public")
            : t("assets.table.filters.private")}
        </Badge>
      }
      footer={
        onDelete ? (
          <AlertDialog>
            <AlertDialogTrigger asChild>
              <Button
                disabled={deleteDisabled}
                variant="destructive"
                size="sm"
                className="ml-auto shrink-0"
                type="button"
              >
                <Trash className="size-4" />
                {t("common.buttons.delete")}
              </Button>
            </AlertDialogTrigger>
            <AlertDialogContent>
              <AlertDialogHeader>
                <AlertDialogTitle>
                  {t("assets.table.delete.title")}
                </AlertDialogTitle>
                <AlertDialogDescription>
                  {t("assets.table.delete.description")}
                </AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel>
                  {t("assets.table.delete.cancel")}
                </AlertDialogCancel>
                <AlertDialogAction variant="destructive" asChild>
                  <Button onClick={() => void onDelete()}>
                    {t("assets.table.delete.confirm")}
                  </Button>
                </AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>
        ) : undefined
      }
      className={selected ? "bg-accent" : undefined}
    >
      <div className="flex flex-col items-center gap-2 text-center">
        <AssetPreview asset={asset} />
        {asset.description ? (
          <span className="min-w-0 break-words">{asset.description}</span>
        ) : null}
      </div>
    </MobileRowCard>
  );
}

export function AssetFileCardSkeleton() {
  return (
    <MobileRowCard
      select={<div className="size-4 rounded-sm border" />}
      title={<Skeleton className="h-4 w-40" />}
    >
      <div className="flex flex-col items-center gap-2">
        <Skeleton className="size-20 shrink-0 rounded-md" />
        <Skeleton className="h-4 w-40" />
      </div>
    </MobileRowCard>
  );
}
