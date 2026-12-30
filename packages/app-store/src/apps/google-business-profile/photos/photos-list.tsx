"use client";

import { useI18n } from "@hacado/i18n/client";
import { AssetFileCardSkeleton } from "@hacado/ui-admin/asset-file-card";
import { AssetPreview } from "@hacado/ui-admin/asset-preview";
import { MobileRowCard } from "@hacado/ui-admin/data-table";
import { EmptyState } from "@hacado/ui-admin/empty-state";
import { Button } from "@hacado/ui/button";
import { Plus, Trash } from "lucide-react";
import { GoogleBusinessProfilePageControls } from "../components/page-controls";
import type { GbpMediaItem } from "../models";
import {
  GoogleBusinessProfileAdminKeys,
  GoogleBusinessProfileAdminNamespace,
  googleBusinessProfileAdminNamespace,
} from "../translations/types";

function categoryLabel(
  t: (
    key:
      | "form.photos.categories.ADDITIONAL"
      | "form.photos.categories.COVER"
      | "form.photos.categories.PROFILE"
      | "form.photos.categories.EXTERIOR"
      | "form.photos.categories.INTERIOR"
      | "form.photos.categories.PRODUCT"
      | "form.photos.categories.AT_WORK"
      | "form.photos.categories.TEAMS",
  ) => string,
  category?: string,
) {
  if (
    category === "ADDITIONAL" ||
    category === "COVER" ||
    category === "PROFILE" ||
    category === "EXTERIOR" ||
    category === "INTERIOR" ||
    category === "PRODUCT" ||
    category === "AT_WORK" ||
    category === "TEAMS"
  ) {
    return t(`form.photos.categories.${category}`);
  }

  return category || t("form.photos.categories.ADDITIONAL");
}

const CATEGORY_ORDER = [
  "COVER",
  "PROFILE",
  "EXTERIOR",
  "INTERIOR",
  "PRODUCT",
  "AT_WORK",
  "TEAMS",
  "ADDITIONAL",
] as const;

function categoryRank(category?: string) {
  const index = CATEGORY_ORDER.indexOf(
    category as (typeof CATEGORY_ORDER)[number],
  );

  return index === -1 ? CATEGORY_ORDER.length : index;
}

function PhotoCard({
  photo,
  onDelete,
}: {
  photo: GbpMediaItem;
  onDelete: (photo: GbpMediaItem) => void;
}) {
  const t = useI18n<
    GoogleBusinessProfileAdminNamespace,
    GoogleBusinessProfileAdminKeys
  >(googleBusinessProfileAdminNamespace);

  const previewSrc = photo.thumbnailUrl || photo.googleUrl;

  return (
    <MobileRowCard
      title={categoryLabel(t, photo.category)}
      footer={
        <Button
          type="button"
          variant="destructive"
          size="sm"
          className="ml-auto shrink-0"
          onClick={() => onDelete(photo)}
        >
          <Trash className="size-4" />
          {t("form.photos.delete")}
        </Button>
      }
    >
      <div className="flex flex-col items-center gap-2 text-center">
        {previewSrc ? (
          <AssetPreview
            src={previewSrc}
            mimeType="image/jpeg"
            description={photo.description}
          />
        ) : null}
        {photo.description ? (
          <span className="min-w-0 break-words">{photo.description}</span>
        ) : null}
      </div>
    </MobileRowCard>
  );
}

export function GoogleBusinessProfilePhotosList({
  photos,
  loading,
  page,
  hasPrevious,
  hasNext,
  onPrevious,
  onNext,
  onCreate,
  onDelete,
}: {
  photos: GbpMediaItem[];
  loading: boolean;
  page: number;
  hasPrevious: boolean;
  hasNext: boolean;
  onPrevious: () => void;
  onNext: () => void;
  onCreate: () => void;
  onDelete: (photo: GbpMediaItem) => void;
}) {
  const t = useI18n<
    GoogleBusinessProfileAdminNamespace,
    GoogleBusinessProfileAdminKeys
  >(googleBusinessProfileAdminNamespace);

  const sortedPhotos = [...photos].sort(
    (a, b) => categoryRank(a.category) - categoryRank(b.category),
  );

  if (loading && photos.length === 0) {
    return (
      <div className="flex w-full flex-col gap-2">
        <AssetFileCardSkeleton />
        <AssetFileCardSkeleton />
        <AssetFileCardSkeleton />
      </div>
    );
  }

  if (photos.length === 0) {
    return (
      <EmptyState
        title={t("form.photos.empty")}
        action={
          <Button type="button" onClick={onCreate}>
            <Plus className="h-4 w-4" />
            {t("form.photos.add")}
          </Button>
        }
      />
    );
  }

  return (
    <div className="flex w-full flex-col gap-2">
      {sortedPhotos.map((photo) => (
        <PhotoCard key={photo.name} photo={photo} onDelete={onDelete} />
      ))}
      <GoogleBusinessProfilePageControls
        page={page}
        hasPrevious={hasPrevious}
        hasNext={hasNext}
        disabled={loading}
        onPrevious={onPrevious}
        onNext={onNext}
      />
    </div>
  );
}
