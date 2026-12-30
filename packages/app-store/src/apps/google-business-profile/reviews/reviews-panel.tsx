"use client";

import { appsApi } from "@hacado/api-sdk/admin/apps";
import { AdminApiError } from "@hacado/api-sdk/admin/utils";
import { useI18n } from "@hacado/i18n/client";
import { TableToolbarActionLabel } from "@hacado/ui-admin/data-table";
import { AlertModal } from "@hacado/ui/alert-modal";
import { Button } from "@hacado/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@hacado/ui/select";
import { toast, toastPromise } from "@hacado/ui/sonner";
import { RefreshCw } from "lucide-react";
import React from "react";
import { GBP_LIST_PAGE_SIZE } from "../components/use-google-page";
import type { GbpReviewItem, GbpReviewSummary } from "../models";
import { reviewResourceId } from "../service/google-client";
import {
  sortGoogleReviews,
  type GoogleReviewsSort,
} from "../service/reviews-query";
import {
  GoogleBusinessProfileAdminKeys,
  GoogleBusinessProfileAdminNamespace,
  googleBusinessProfileAdminNamespace,
} from "../translations/types";
import { GoogleBusinessProfileReviewReplyDialog } from "./review-reply-dialog";
import { GoogleBusinessProfileReviewsList } from "./reviews-list";

type ReviewsResponse = {
  items: GbpReviewItem[];
  summary: GbpReviewSummary;
  unavailableReason?: string;
  fetchedAt?: string;
};

const ADMIN_REVIEW_SORTS = ["newest", "unanswered"] as const;

type AdminReviewSort = (typeof ADMIN_REVIEW_SORTS)[number];

function isAdminReviewSort(value: string): value is AdminReviewSort {
  return ADMIN_REVIEW_SORTS.includes(value as AdminReviewSort);
}

export const GoogleBusinessProfileReviewsPanel: React.FC<{
  appId: string;
  reviewId?: string;
}> = ({ appId, reviewId }) => {
  const t = useI18n<
    GoogleBusinessProfileAdminNamespace,
    GoogleBusinessProfileAdminKeys
  >(googleBusinessProfileAdminNamespace);

  const [reviews, setReviews] = React.useState<GbpReviewItem[]>([]);
  const [summary, setSummary] = React.useState<GbpReviewSummary>();
  const [unavailableReason, setUnavailableReason] = React.useState<string>();
  const [loading, setLoading] = React.useState(true);
  const [sort, setSort] = React.useState<AdminReviewSort>("newest");
  const [pageIndex, setPageIndex] = React.useState(0);
  const [replying, setReplying] = React.useState<GbpReviewItem>();
  const [deleting, setDeleting] = React.useState<GbpReviewItem>();
  const [busy, setBusy] = React.useState(false);
  const openedReviewId = React.useRef<string | undefined>(undefined);

  const load = React.useCallback(async () => {
    setLoading(true);
    try {
      const data = await appsApi.callAdminApp<ReviewsResponse>(
        appId,
        "reviews",
        {
          method: "GET",
          query: {
            all: "1",
            refresh: "1",
          },
        },
      );

      setReviews(data.items ?? []);
      setSummary(data.summary);
      setUnavailableReason(data.unavailableReason);
    } catch (error) {
      console.error(error);
      toast.error(
        error instanceof AdminApiError && error.status === 401
          ? t("toast.reconnect_required")
          : t("toast.request_error"),
      );
    } finally {
      setLoading(false);
    }
  }, [appId, t]);

  React.useEffect(() => {
    void load();
  }, [load]);

  const sorted = React.useMemo(
    () => sortGoogleReviews(reviews, sort satisfies GoogleReviewsSort),
    [reviews, sort],
  );

  const pageCount = Math.max(1, Math.ceil(sorted.length / GBP_LIST_PAGE_SIZE));
  const safePageIndex = Math.min(pageIndex, pageCount - 1);
  const pageStart = safePageIndex * GBP_LIST_PAGE_SIZE;
  const visible = sorted.slice(pageStart, pageStart + GBP_LIST_PAGE_SIZE);

  React.useEffect(() => {
    if (pageIndex !== safePageIndex) {
      setPageIndex(safePageIndex);
    }
  }, [pageIndex, safePageIndex]);

  React.useEffect(() => {
    if (!reviewId || loading || openedReviewId.current === reviewId) return;

    const matchIndex = sorted.findIndex(
      (review) => review.id === reviewId || review.reviewId === reviewId,
    );

    if (matchIndex < 0) return;

    openedReviewId.current = reviewId;
    setPageIndex(Math.floor(matchIndex / GBP_LIST_PAGE_SIZE));
    setReplying(sorted[matchIndex]);
  }, [loading, reviewId, sorted]);

  const deleteReply = async () => {
    if (!deleting) return;

    setBusy(true);
    try {
      await toastPromise(
        appsApi.callAdminApp(appId, "reviews-reply-delete", {
          method: "POST",
          data: { reviewId: reviewResourceId(deleting) },
        }),
        {
          success: t("toast.changes_saved"),
          error: t("toast.request_error"),
        },
      );

      setDeleting(undefined);
      await load();
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0 space-y-1">
          <p className="text-sm text-muted-foreground">
            {t("form.reviews.hint")}
          </p>
          {summary ? (
            <p className="text-xs text-muted-foreground">
              {t("form.reviews.summary", {
                rating: summary.averageRating.toFixed(1),
                count: summary.reviewCount,
              })}
            </p>
          ) : null}
          {unavailableReason ? (
            <p className="text-xs text-muted-foreground">
              {t("statusText.reviews_unverified")}
            </p>
          ) : null}
        </div>
        <div className="flex shrink-0 items-center gap-2">
          <Select
            value={sort}
            disabled={loading}
            onValueChange={(value) => {
              if (!isAdminReviewSort(value)) return;

              setSort(value);
              setPageIndex(0);
            }}
          >
            <SelectTrigger size="sm" className="w-[11.5rem] shrink-0 px-2.5">
              <SelectValue placeholder={t("form.reviews.sort.label")} />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="newest">
                {t("form.reviews.sort.newest")}
              </SelectItem>
              <SelectItem value="unanswered">
                {t("form.reviews.sort.unanswered")}
              </SelectItem>
            </SelectContent>
          </Select>
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={loading}
            onClick={() => void load()}
          >
            <RefreshCw className="size-4" />
            <TableToolbarActionLabel>
              {t("form.reviews.refresh")}
            </TableToolbarActionLabel>
          </Button>
        </div>
      </div>
      <GoogleBusinessProfileReviewsList
        reviews={visible}
        loading={loading}
        page={safePageIndex + 1}
        hasPrevious={safePageIndex > 0}
        hasNext={pageStart + GBP_LIST_PAGE_SIZE < sorted.length}
        onPrevious={() => setPageIndex((index) => Math.max(0, index - 1))}
        onNext={() =>
          setPageIndex((index) => Math.min(pageCount - 1, index + 1))
        }
        onReply={setReplying}
        onDelete={setDeleting}
      />
      <GoogleBusinessProfileReviewReplyDialog
        appId={appId}
        open={!!replying}
        review={replying}
        onOpenChange={(open) => {
          if (!open) setReplying(undefined);
        }}
        onSaved={() => void load()}
      />
      <AlertModal
        isOpen={!!deleting}
        onClose={() => setDeleting(undefined)}
        onConfirm={() => void deleteReply()}
        loading={busy}
        title={t("form.reviews.deleteReply")}
        description={t("form.reviews.deleteConfirm")}
        continueButton={t("form.reviews.deleteReply")}
      />
    </div>
  );
};
