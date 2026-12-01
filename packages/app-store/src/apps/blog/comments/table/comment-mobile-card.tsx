"use client";

import { useI18n, useLocale } from "@hacado/i18n/client";
import {
  MobileRowCard,
  MobileRowCardDetail,
} from "@hacado/ui-admin/data-table";
import { Badge } from "@hacado/ui/badge";
import { Button } from "@hacado/ui/button";
import { Checkbox } from "@hacado/ui/checkbox";
import { useTimeZone } from "@hacado/ui/context";
import { Link } from "@hacado/ui/link";
import {
  ResponsiveDialog as Dialog,
  ResponsiveDialogClose as DialogClose,
  ResponsiveDialogContent as DialogContent,
  ResponsiveDialogFooter as DialogFooter,
  ResponsiveDialogHeader as DialogHeader,
  ResponsiveDialogTitle as DialogTitle,
  ResponsiveDialogTrigger as DialogTrigger,
} from "@hacado/ui/responsive-dialog";
import { Row } from "@tanstack/react-table";
import { DateTime } from "luxon";
import {
  BlogAdminKeys,
  BlogAdminNamespace,
  blogAdminNamespace,
} from "../../translations/types";
import { CellAction } from "./cell-action";
import { CommentsTableRow } from "./columns";

const COMMENT_PREVIEW_MAX = 160;

function CommentBodyPreview({ body }: { body: string }) {
  const t = useI18n<BlogAdminNamespace, BlogAdminKeys>(blogAdminNamespace);
  const tUi = useI18n("ui");
  const truncated = body.length > COMMENT_PREVIEW_MAX;

  return (
    <div className="mt-1 flex flex-col gap-1 border-t pt-2">
      <p className="text-xs font-medium uppercase tracking-wide">
        {t("comments.table.columns.body.label")}
      </p>
      <div className="inline whitespace-pre-wrap text-foreground">
        {truncated ? `${body.slice(0, COMMENT_PREVIEW_MAX)}…` : body}
        {truncated ? (
          <Dialog>
            <DialogTrigger asChild>
              <Button
                type="button"
                variant="link-dashed"
                size="sm"
                className="h-auto px-0 py-0 text-sm ml-2"
              >
                {t("comments.table.mobile.viewMore")}
              </Button>
            </DialogTrigger>
            <DialogContent className="flex max-h-[85vh] flex-col sm:max-w-[80%]">
              <DialogHeader>
                <DialogTitle>
                  {t("comments.table.columns.body.dialogTitle")}
                </DialogTitle>
              </DialogHeader>
              <div className="min-h-0 flex-1 overflow-auto whitespace-pre-wrap">
                {body}
              </div>
              <DialogFooter>
                <DialogClose asChild>
                  <Button variant="secondary">{tUi("dialog.close")}</Button>
                </DialogClose>
              </DialogFooter>
            </DialogContent>
          </Dialog>
        ) : null}
      </div>
    </div>
  );
}

export function CommentMobileCard({
  data: comment,
  row,
}: {
  data: CommentsTableRow;
  row: Row<CommentsTableRow>;
}) {
  const t = useI18n<BlogAdminNamespace, BlogAdminKeys>(blogAdminNamespace);
  const tUi = useI18n("ui");
  const locale = useLocale();
  const timeZone = useTimeZone();
  const postLabel = comment.postTitle ?? comment.postId;

  const createdAt = DateTime.fromJSDate(new Date(comment.createdAt)).setZone(
    timeZone,
  );

  return (
    <MobileRowCard
      select={
        <Checkbox
          checked={row.getIsSelected()}
          onCheckedChange={(value) => row.toggleSelected(!!value)}
          aria-label={tUi("common.selectRow")}
        />
      }
      title={comment.authorName}
      status={
        <Badge
          size="sm"
          variant={comment.status === "approved" ? "default" : "secondary"}
        >
          {t(`comments.status.${comment.status}` satisfies BlogAdminKeys)}
        </Badge>
      }
      footer={
        <>
          <div className="min-w-0 flex-1 text-sm text-muted-foreground">
            {createdAt.isValid
              ? t("comments.table.mobile.createdAt", {
                  date: createdAt.toLocaleString(DateTime.DATETIME_MED, {
                    locale,
                  }),
                })
              : null}
          </div>
          <div className="flex shrink-0 items-center gap-1">
            <CellAction comment={comment} appId={comment.appId} />
          </div>
        </>
      }
    >
      <MobileRowCardDetail label={t("comments.table.columns.post")}>
        <Link
          href={`/dashboard/blog/edit?id=${comment.postId}`}
          variant="underline"
          className="truncate"
        >
          {postLabel}
        </Link>
      </MobileRowCardDetail>
      <MobileRowCardDetail label={t("comments.table.columns.authorEmail")}>
        <span className="break-all">{comment.authorEmail}</span>
      </MobileRowCardDetail>
      {comment.body ? <CommentBodyPreview body={comment.body} /> : null}
    </MobileRowCard>
  );
}

/** Structural prototype for AutoSkeleton — keep in sync with the live card layout. */
export function CommentMobileCardSkeleton() {
  return (
    <MobileRowCard
      select={<div className="size-4 rounded-sm border" />}
      title="Author name"
      status={<div className="h-5 w-16 rounded-full border" />}
      footer={
        <>
          <div className="min-w-0 flex-1 text-sm text-muted-foreground">
            Submitted Jan 1, 2026, 10:00 AM
          </div>
          <div className="size-8 rounded-md border" />
        </>
      }
    >
      <MobileRowCardDetail label="Post">Post title</MobileRowCardDetail>
      <MobileRowCardDetail label="Email">
        author@example.com
      </MobileRowCardDetail>
      <div className="mt-1 flex flex-col gap-1 border-t pt-2">
        <p className="text-xs font-medium uppercase tracking-wide">Comment</p>
        <p className="whitespace-pre-wrap text-foreground">
          Comment body preview…
        </p>
      </div>
    </MobileRowCard>
  );
}
