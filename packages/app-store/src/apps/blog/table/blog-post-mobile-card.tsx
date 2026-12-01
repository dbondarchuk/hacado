"use client";

import { useI18n, useLocale } from "@hacado/i18n/client";
import {
  MobileRowCard,
  MobileRowCardChevronLink,
  MobileRowCardDetail,
} from "@hacado/ui-admin/data-table";
import { Badge } from "@hacado/ui/badge";
import { Checkbox } from "@hacado/ui/checkbox";
import { useTimeZone } from "@hacado/ui/context";
import { Link } from "@hacado/ui/link";
import { Row } from "@tanstack/react-table";
import { DateTime } from "luxon";
import { BlogPost } from "../models";
import {
  BlogAdminKeys,
  BlogAdminNamespace,
  blogAdminNamespace,
} from "../translations/types";
import { CellAction } from "./cell-action";

type BlogPostRow = BlogPost & { appId: string };

export function BlogPostMobileCard({
  data: post,
  row,
}: {
  data: BlogPostRow;
  row: Row<BlogPostRow>;
}) {
  const t = useI18n<BlogAdminNamespace, BlogAdminKeys>(blogAdminNamespace);
  const tUi = useI18n("ui");
  const locale = useLocale();
  const timeZone = useTimeZone();
  const href = `/dashboard/blog/edit?id=${post._id}`;
  const commentsHref = `/dashboard/blog/comments?postId=${post._id}`;
  const commentsCount = post.totalCommentsCount ?? 0;

  const publicationDate = post.publicationDate
    ? DateTime.fromJSDate(new Date(post.publicationDate)).setZone(timeZone)
    : null;

  return (
    <MobileRowCard
      href={href}
      select={
        <Checkbox
          checked={row.getIsSelected()}
          onCheckedChange={(value) => row.toggleSelected(!!value)}
          aria-label={tUi("common.selectRow")}
        />
      }
      title={post.title}
      status={
        <Badge size="sm" variant={post.isPublished ? "default" : "secondary"}>
          {post.isPublished
            ? t("table.columns.published")
            : t("table.columns.draft")}
        </Badge>
      }
      footer={
        <>
          <div className="min-w-0 flex-1 text-sm text-muted-foreground">
            {publicationDate?.isValid
              ? t("table.mobile.publicationDate", {
                  date: publicationDate.toLocaleString(DateTime.DATETIME_MED, {
                    locale,
                  }),
                })
              : null}
          </div>
          <div className="flex shrink-0 items-center gap-1">
            <CellAction blogPost={post} appId={post.appId} />
            <MobileRowCardChevronLink href={href} label={post.title} />
          </div>
        </>
      }
    >
      <MobileRowCardDetail label={t("table.columns.slug")}>
        <code className="font-mono text-sm">{post.slug}</code>
      </MobileRowCardDetail>
      <MobileRowCardDetail label={t("table.columns.comments")}>
        <Link href={commentsHref} variant="underline">
          {commentsCount}
        </Link>
      </MobileRowCardDetail>
      {post.tags?.length ? (
        <MobileRowCardDetail label={t("table.columns.tags")}>
          <div className="flex flex-wrap gap-1">
            {post.tags.slice(0, 3).map((tag) => (
              <span
                key={tag}
                className="rounded-md bg-secondary px-2 py-1 text-xs"
              >
                {tag}
              </span>
            ))}
            {post.tags.length > 3 ? (
              <span className="px-2 py-1 text-xs text-muted-foreground">
                +{post.tags.length - 3}
              </span>
            ) : null}
          </div>
        </MobileRowCardDetail>
      ) : null}
    </MobileRowCard>
  );
}

/** Structural prototype for AutoSkeleton — keep in sync with the live card layout. */
export function BlogPostMobileCardSkeleton() {
  return (
    <MobileRowCard
      select={<div className="size-4 rounded-sm border" />}
      title="Post title"
      status={<div className="h-5 w-16 rounded-full border" />}
      footer={
        <>
          <div className="min-w-0 flex-1 text-sm text-muted-foreground">
            Published Jan 1, 2026, 10:00 AM
          </div>
          <div className="size-8 rounded-md border" />
        </>
      }
    >
      <MobileRowCardDetail label="Slug">
        <code className="font-mono text-sm">post-slug</code>
      </MobileRowCardDetail>
      <MobileRowCardDetail label="Comments">3</MobileRowCardDetail>
    </MobileRowCard>
  );
}
