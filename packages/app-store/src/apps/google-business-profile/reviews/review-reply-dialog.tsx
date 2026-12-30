"use client";

import { appsApi } from "@hacado/api-sdk/admin/apps";
import { useI18n } from "@hacado/i18n/client";
import { Button } from "@hacado/ui/button";
import { cn } from "@hacado/ui/cn";
import { Label } from "@hacado/ui/label";
import {
  ResponsiveDialog as Dialog,
  ResponsiveDialogContent as DialogContent,
  ResponsiveDialogFooter as DialogFooter,
  ResponsiveDialogHeader as DialogHeader,
  ResponsiveDialogTitle as DialogTitle,
} from "@hacado/ui/responsive-dialog";
import { toastPromise } from "@hacado/ui/sonner";
import { Textarea } from "@hacado/ui/textarea";
import {
  TextareaGroup,
  TextareaGroupFooter,
  textareaGroupControlClassName,
} from "@hacado/ui/textarea-group";
import React from "react";
import { GoogleBusinessProfileReviewAiChrome } from "../ai/review-chrome";
import { GBP_REVIEW_REPLY_MAX, type GbpReviewItem } from "../models";
import { reviewResourceId } from "../service/google-client";
import {
  GoogleBusinessProfileAdminKeys,
  GoogleBusinessProfileAdminNamespace,
  googleBusinessProfileAdminNamespace,
} from "../translations/types";
import { ReviewPhotoStrip } from "./reviews-list";

export function GoogleBusinessProfileReviewReplyDialog({
  appId,
  open,
  review,
  onOpenChange,
  onSaved,
}: {
  appId: string;
  open: boolean;
  review?: GbpReviewItem;
  onOpenChange: (open: boolean) => void;
  onSaved: () => Promise<void> | void;
}) {
  const t = useI18n<
    GoogleBusinessProfileAdminNamespace,
    GoogleBusinessProfileAdminKeys
  >(googleBusinessProfileAdminNamespace);

  const [comment, setComment] = React.useState("");
  const [busy, setBusy] = React.useState(false);
  const editing = Boolean(review?.reply?.trim());

  React.useEffect(() => {
    if (!open) return;

    setComment(review?.reply ?? "");
  }, [open, review]);

  const save = async () => {
    if (!review || !comment.trim() || comment.length > GBP_REVIEW_REPLY_MAX) {
      return;
    }

    setBusy(true);
    try {
      await toastPromise(
        appsApi.callAdminApp(appId, "reviews-reply", {
          method: "PUT",
          data: {
            reviewId: reviewResourceId(review),
            comment: comment.trim(),
          },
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
      <DialogContent
        data-avo-dock=""
        className="flex max-h-[100dvh] w-full flex-col overflow-hidden sm:max-w-2xl data-[avo-docked=side]:sm:max-w-[72rem]"
      >
        <DialogHeader className="shrink-0">
          <DialogTitle>
            {editing ? t("form.reviews.editReply") : t("form.reviews.reply")}
          </DialogTitle>
        </DialogHeader>
        <div className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto overscroll-contain px-3 py-3 [scrollbar-gutter:stable]">
          {review ? (
            <div className="space-y-1 rounded-lg border p-3">
              <p className="text-sm font-medium">
                {review.author} · {review.rating}/5
              </p>
              <p className="whitespace-pre-wrap text-sm text-muted-foreground">
                {review.comment.trim() || t("form.reviews.noComment")}
              </p>
              <ReviewPhotoStrip
                photoUrls={review.photoUrls}
                author={review.author}
              />
            </div>
          ) : null}
          <Label>{t("form.reviews.replyLabel")}</Label>
          <TextareaGroup>
            {open && review ? (
              <GoogleBusinessProfileReviewAiChrome
                appId={appId}
                reviewId={review.id}
                author={review.author}
                rating={review.rating}
                reviewComment={review.comment}
                draft={comment}
                disabled={busy}
                onApply={(next) =>
                  setComment(next.slice(0, GBP_REVIEW_REPLY_MAX))
                }
              />
            ) : null}
            <Textarea
              value={comment}
              onChange={(event) => setComment(event.target.value)}
              placeholder={t("form.reviews.replyLabel")}
              disabled={busy}
              rows={6}
              maxLength={GBP_REVIEW_REPLY_MAX}
              className={cn(textareaGroupControlClassName, "min-h-32")}
            />
            <TextareaGroupFooter>
              <span className="ml-auto text-[11px] tabular-nums text-muted-foreground">
                {t("form.posts.characterCount", {
                  count: comment.length,
                  max: GBP_REVIEW_REPLY_MAX,
                })}
              </span>
            </TextareaGroupFooter>
          </TextareaGroup>
        </div>
        <DialogFooter className="shrink-0">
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
            disabled={
              busy || !comment.trim() || comment.length > GBP_REVIEW_REPLY_MAX
            }
            onClick={() => void save()}
          >
            {editing
              ? t("form.reviews.updateReply")
              : t("form.reviews.postReply")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
