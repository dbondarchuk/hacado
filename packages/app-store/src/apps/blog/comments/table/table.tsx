"use client";

import { useI18n } from "@hacado/i18n/client";
import { WithTotal } from "@hacado/types/database";
import { DataTable, DataTableSkeleton } from "@hacado/ui-admin/data-table";
import { useDebounce } from "@hacado/ui/hooks";
import { toast } from "@hacado/ui/sonner";
import { useQueryStates } from "nuqs";
import React, { useEffect, useMemo, useState } from "react";
import { getBlogComments } from "../../actions";
import { BlogCommentListItem, BlogCommentStatus } from "../../models";
import {
  BlogAdminKeys,
  BlogAdminNamespace,
  blogAdminNamespace,
} from "../../translations/types";
import { columns, CommentsTableRow } from "./columns";
import {
  CommentMobileCard,
  CommentMobileCardSkeleton,
} from "./comment-mobile-card";
import { searchParams } from "./search-params";

export const CommentsTable: React.FC<{
  appId: string;
  showEmpty?: boolean;
}> = ({ appId, showEmpty = true }) => {
  const [query] = useQueryStates(searchParams);
  const delayedQuery = useDebounce(query, 100);
  const t = useI18n("admin");
  const tBlog = useI18n<BlogAdminNamespace, BlogAdminKeys>(blogAdminNamespace);

  const [loading, setLoading] = useState(true);
  const [response, setResponse] = useState<WithTotal<BlogCommentListItem>>({
    items: [],
    total: 0,
  });

  useEffect(() => {
    const fn = async () => {
      setLoading(true);
      try {
        const page = delayedQuery.page;
        const limit = delayedQuery.limit;
        const offset = (page - 1) * limit;
        const res = await getBlogComments(appId, {
          offset,
          limit,
          search: delayedQuery.search || undefined,
          sort: delayedQuery.sort,
          postId: delayedQuery.postId?.length ? delayedQuery.postId : undefined,
          status: delayedQuery.status?.length
            ? (delayedQuery.status as BlogCommentStatus[])
            : undefined,
          range:
            delayedQuery.start || delayedQuery.end
              ? {
                  start: delayedQuery.start ?? undefined,
                  end: delayedQuery.end ?? undefined,
                }
              : undefined,
        });

        setResponse({
          items: res.items ?? [],
          total: res.total,
        });
      } catch (e: unknown) {
        console.error(e);
        toast.error(t("common.toasts.error"));
      } finally {
        setLoading(false);
      }
    };

    void fn();
  }, [appId, delayedQuery, t]);

  const data = useMemo(
    (): CommentsTableRow[] =>
      response.items.map((item) => ({ ...item, appId })),
    [response.items, appId],
  );

  return loading ? (
    <DataTableSkeleton
      rowCount={10}
      columnCount={columns.length}
      MobileRow={CommentMobileCardSkeleton}
    />
  ) : (
    <DataTable
      columns={columns}
      data={data}
      totalItems={response.total}
      sortSchemaDefault={searchParams.sort.defaultValue}
      MobileCard={CommentMobileCard}
      emptyState={
        showEmpty
          ? {
              title: tBlog("comments.table.empty"),
            }
          : undefined
      }
    />
  );
};
