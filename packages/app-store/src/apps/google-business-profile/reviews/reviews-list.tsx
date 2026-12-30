"use client";

import { useI18n } from "@hacado/i18n/client";
import {
  MobileRowCard,
  TableDateTime,
  TableToolbarActionLabel,
} from "@hacado/ui-admin/data-table";
import { EmptyState } from "@hacado/ui-admin/empty-state";
import { ImageGalleryPreview } from "@hacado/ui-admin/image-gallery-preview";
import { AutoSkeleton } from "@hacado/ui/auto-skeleton";
import { Badge } from "@hacado/ui/badge";
import { Button } from "@hacado/ui/button";
import { cn } from "@hacado/ui/cn";
import { Pencil, Reply, Star, Trash, User } from "lucide-react";
import { GoogleBusinessProfilePageControls } from "../components/page-controls";
import type { GbpReviewItem } from "../models";
import { reviewHasReply } from "../service/reviews-query";
import {
  GoogleBusinessProfileAdminKeys,
  GoogleBusinessProfileAdminNamespace,
  googleBusinessProfileAdminNamespace,
} from "../translations/types";

function ReviewerAvatar({ name, src }: { name: string; src?: string }) {
  if (src) {
    return (
      <img
        src={src}
        alt={name}
        className="size-8 shrink-0 rounded-full object-cover"
      />
    );
  }

  return (
    <span
      className="flex size-8 shrink-0 items-center justify-center rounded-full bg-muted text-muted-foreground"
      aria-hidden
      title={name}
    >
      <User className="size-4" />
    </span>
  );
}

export function ReviewPhotoStrip({
  photoUrls,
  author,
}: {
  photoUrls?: string[];
  author: string;
}) {
  const t = useI18n<
    GoogleBusinessProfileAdminNamespace,
    GoogleBusinessProfileAdminKeys
  >(googleBusinessProfileAdminNamespace);

  if (!photoUrls?.length) return null;

  const alt = t("form.reviews.photo", { author });

  return (
    <ImageGalleryPreview
      images={photoUrls.map((src) => ({ src, alt }))}
      showAltAsDescription
    />
  );
}

function ReviewRating({ rating }: { rating: number }) {
  const t = useI18n<
    GoogleBusinessProfileAdminNamespace,
    GoogleBusinessProfileAdminKeys
  >(googleBusinessProfileAdminNamespace);

  const filled = Math.max(0, Math.min(5, Math.round(rating)));

  return (
    <span
      className="inline-flex items-center gap-0.5"
      title={t("form.reviews.rating", { rating })}
      aria-label={t("form.reviews.rating", { rating })}
    >
      {Array.from({ length: 5 }, (_, index) => (
        <Star
          key={index}
          className={cn(
            "size-4",
            index < filled
              ? "fill-amber-400 text-amber-400"
              : "fill-transparent text-muted-foreground/35",
          )}
        />
      ))}
      <span className="ml-1 text-sm font-semibold tabular-nums text-foreground">
        {rating}
      </span>
    </span>
  );
}

function ReviewCard({
  review,
  onReply,
  onDelete,
}: {
  review: GbpReviewItem;
  onReply: (review: GbpReviewItem) => void;
  onDelete: (review: GbpReviewItem) => void;
}) {
  const t = useI18n<
    GoogleBusinessProfileAdminNamespace,
    GoogleBusinessProfileAdminKeys
  >(googleBusinessProfileAdminNamespace);

  const hasReply = reviewHasReply(review);

  return (
    <MobileRowCard
      select={
        <ReviewerAvatar name={review.author} src={review.profilePhotoUrl} />
      }
      title={review.author}
      status={
        <div className="flex flex-col items-end gap-1">
          <ReviewRating rating={review.rating} />
          <Badge size="sm" variant={hasReply ? "secondary" : "warning"}>
            {hasReply
              ? t("form.reviews.replied")
              : t("form.reviews.unanswered")}
          </Badge>
        </div>
      }
      footer={
        <>
          <div className="min-w-0 flex-1 truncate text-sm text-muted-foreground">
            {review.createTime ? (
              <TableDateTime value={review.createTime} />
            ) : null}
          </div>
          <div className="ml-auto flex shrink-0 items-center gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => onReply(review)}
            >
              {hasReply ? (
                <Pencil className="size-4" />
              ) : (
                <Reply className="size-4" />
              )}
              <TableToolbarActionLabel>
                {hasReply
                  ? t("form.reviews.editReply")
                  : t("form.reviews.reply")}
              </TableToolbarActionLabel>
            </Button>
            {hasReply ? (
              <Button
                type="button"
                variant="destructive"
                size="sm"
                onClick={() => onDelete(review)}
              >
                <Trash className="size-4" />
                <TableToolbarActionLabel>
                  {t("form.reviews.deleteReply")}
                </TableToolbarActionLabel>
              </Button>
            ) : null}
          </div>
        </>
      }
    >
      <p className="whitespace-pre-wrap break-words text-left text-foreground">
        {review.comment.trim() || t("form.reviews.noComment")}
      </p>
      <ReviewPhotoStrip photoUrls={review.photoUrls} author={review.author} />
      {hasReply ? (
        <div className="mt-1 flex flex-col gap-1 rounded-lg border bg-muted/40 p-3 text-left">
          <p className="text-xs font-medium uppercase tracking-wide text-foreground">
            {t("form.reviews.ownerReply")}
          </p>
          <p className="whitespace-pre-wrap break-words text-sm text-foreground">
            {review.reply}
          </p>
        </div>
      ) : null}
    </MobileRowCard>
  );
}

function ReviewCardSkeleton() {
  return (
    <AutoSkeleton loading>
      <MobileRowCard
        select={
          <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-muted">
            <User className="size-4" />
          </span>
        }
        title="Reviewer name"
        status={
          <div className="flex flex-col items-end gap-1">
            <span className="inline-flex items-center gap-0.5">
              <Star className="size-4" />
              <Star className="size-4" />
              <Star className="size-4" />
              <Star className="size-4" />
              <Star className="size-4" />
              <span className="ml-1 text-sm font-semibold">5</span>
            </span>
            <Badge size="sm" variant="warning">
              Needs reply
            </Badge>
          </div>
        }
        footer={
          <>
            <div className="min-w-0 flex-1 truncate text-sm text-muted-foreground">
              Jan 1, 2026, 10:00 AM
            </div>
            <div className="ml-auto flex shrink-0 items-center gap-2">
              <Button type="button" variant="outline" size="sm">
                Reply
              </Button>
            </div>
          </>
        }
      >
        <p>Review comment preview that spans a couple of lines.</p>
        <div className="size-16 rounded-md bg-muted" />
        <div className="mt-1 flex flex-col gap-1 rounded-lg border p-3">
          <p className="text-xs font-medium uppercase tracking-wide">
            Your reply
          </p>
          <p className="text-sm">Owner reply preview</p>
        </div>
      </MobileRowCard>
    </AutoSkeleton>
  );
}

export function GoogleBusinessProfileReviewsList({
  reviews,
  loading,
  page,
  hasPrevious,
  hasNext,
  onPrevious,
  onNext,
  onReply,
  onDelete,
}: {
  reviews: GbpReviewItem[];
  loading: boolean;
  page: number;
  hasPrevious: boolean;
  hasNext: boolean;
  onPrevious: () => void;
  onNext: () => void;
  onReply: (review: GbpReviewItem) => void;
  onDelete: (review: GbpReviewItem) => void;
}) {
  const t = useI18n<
    GoogleBusinessProfileAdminNamespace,
    GoogleBusinessProfileAdminKeys
  >(googleBusinessProfileAdminNamespace);

  if (loading && reviews.length === 0) {
    return (
      <div className="flex w-full flex-col gap-2">
        <ReviewCardSkeleton />
        <ReviewCardSkeleton />
        <ReviewCardSkeleton />
      </div>
    );
  }

  if (reviews.length === 0) {
    return <EmptyState title={t("form.reviews.empty")} />;
  }

  return (
    <div className="flex w-full flex-col gap-2">
      {reviews.map((review) => (
        <ReviewCard
          key={review.id}
          review={review}
          onReply={onReply}
          onDelete={onDelete}
        />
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
