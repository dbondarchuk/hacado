"use client";

import { useQueryStates } from "nuqs";
import React from "react";
import { searchParams } from "./search-params";

import { useI18n } from "@hacado/i18n/client";
import { WithTotal } from "@hacado/types/database";
import { DataTable, DataTableSkeleton } from "@hacado/ui-admin/data-table";
import { useDebounce } from "@hacado/ui/hooks";
import { Link } from "@hacado/ui/link";
import { toast } from "@hacado/ui/sonner";
import { Plus } from "lucide-react";
import { getBlogPosts } from "../actions";
import { BlogPost } from "../models";
import {
  BlogAdminKeys,
  BlogAdminNamespace,
  blogAdminNamespace,
} from "../translations/types";
import {
  BlogPostMobileCard,
  BlogPostMobileCardSkeleton,
} from "./blog-post-mobile-card";
import { columns } from "./columns";

export const BlogTable: React.FC<{
  appId: string;
  showAdd?: boolean;
}> = ({ appId, showAdd = true }) => {
  const t = useI18n<BlogAdminNamespace, BlogAdminKeys>(blogAdminNamespace);

  const [query] = useQueryStates(searchParams);

  const delayedQuery = useDebounce(query, 100);

  const [loading, setLoading] = React.useState(true);
  const [response, setResponse] = React.useState<
    WithTotal<BlogPost & { appId: string }>
  >({
    items: [],
    total: 0,
  });

  const fn = async (query: typeof delayedQuery) => {
    setLoading(true);

    try {
      const page = query.page;
      const search = query.search || undefined;
      const limit = query.limit;
      const sort = query.sort;

      const offset = (page - 1) * limit;

      const res = await getBlogPosts(appId, {
        offset,
        limit,
        search,
        sort,
        isPublished: undefined, // Show all posts in admin
      });

      setResponse({
        items: res.items?.map((item) => ({ ...item, appId })) || [],
        total: res.total,
      });
    } catch (e: any) {
      console.error(e);
      toast.error(t("table.toast.error_loading_blog_posts"));
    } finally {
      setLoading(false);
    }
  };

  React.useEffect(() => {
    fn(delayedQuery);
  }, [delayedQuery]);

  return loading ? (
    <DataTableSkeleton
      rowCount={10}
      columnCount={columns.length}
      MobileRow={BlogPostMobileCardSkeleton}
    />
  ) : (
    <DataTable
      columns={columns}
      data={response.items}
      totalItems={response.total}
      sortSchemaDefault={searchParams.sort.defaultValue}
      MobileCard={BlogPostMobileCard}
      emptyState={
        showAdd
          ? {
              title: t("table.empty"),
              action: (
                <Link
                  button
                  href="/dashboard/blog/new"
                  size="md"
                  variant="default"
                  aria-label={t("table.actions.create")}
                >
                  <Plus className="h-4 w-4" />
                  {t("table.actions.create")}
                </Link>
              ),
            }
          : undefined
      }
    />
  );
};
