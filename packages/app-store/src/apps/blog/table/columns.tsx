"use client";
import { useI18n } from "@hacado/i18n/client";
import {
  getColumnSortOptions,
  TableDateTime,
  tableSortHeader,
  tableSortMeta,
  tableSortNoopFunction,
} from "@hacado/ui-admin/data-table";
import { Checkbox } from "@hacado/ui/checkbox";
import { Link } from "@hacado/ui/link";
import { ColumnDef } from "@tanstack/react-table";
import { BlogPost } from "../models";
import {
  BlogAdminKeys,
  BlogAdminNamespace,
  blogAdminNamespace,
} from "../translations/types";
import { CellAction } from "./cell-action";

export type BlogPostsTableRow = BlogPost & { appId: string };

export const columns: ColumnDef<BlogPostsTableRow>[] = [
  {
    id: "select",
    header: ({ table }) => {
      const t = useI18n("ui");
      return (
        <Checkbox
          checked={table.getIsAllPageRowsSelected()}
          onCheckedChange={(value) => table.toggleAllPageRowsSelected(!!value)}
          aria-label={t("common.selectAll")}
        />
      );
    },
    cell: ({ row }) => {
      const t = useI18n("ui");
      return (
        <Checkbox
          checked={row.getIsSelected()}
          onCheckedChange={(value) => row.toggleSelected(!!value)}
          aria-label={t("common.selectRow")}
        />
      );
    },
    enableSorting: false,
    enableHiding: false,
  },
  {
    cell: ({ row }) => (
      <Link
        href={`/dashboard/blog/edit?id=${row.original._id}`}
        variant="underline"
        size="sm"
      >
        {row.original.title}
      </Link>
    ),
    id: "title",
    header: tableSortHeader<BlogAdminNamespace, BlogAdminKeys>(
      "table.columns.title",
      "string",
      blogAdminNamespace,
    ),
    meta: tableSortMeta<BlogAdminNamespace, BlogAdminKeys>(
      "table.columns.title",
      "string",
      blogAdminNamespace,
    ),
    sortingFn: tableSortNoopFunction,
  },
  {
    cell: ({ row }) => row.original.slug,
    id: "slug",
    header: tableSortHeader<BlogAdminNamespace, BlogAdminKeys>(
      "table.columns.slug",
      "string",
      blogAdminNamespace,
    ),
    meta: tableSortMeta<BlogAdminNamespace, BlogAdminKeys>(
      "table.columns.slug",
      "string",
      blogAdminNamespace,
    ),
    sortingFn: tableSortNoopFunction,
  },
  {
    cell: ({ row }) => {
      const t = useI18n<BlogAdminNamespace, BlogAdminKeys>(blogAdminNamespace);
      return row.original.isPublished
        ? t("table.columns.published")
        : t("table.columns.draft");
    },
    id: "isPublished",
    header: tableSortHeader<BlogAdminNamespace, BlogAdminKeys>(
      "table.columns.status",
      "string",
      blogAdminNamespace,
    ),
    meta: tableSortMeta<BlogAdminNamespace, BlogAdminKeys>(
      "table.columns.status",
      "string",
      blogAdminNamespace,
    ),
    sortingFn: tableSortNoopFunction,
  },
  {
    cell: ({ row }) => <TableDateTime value={row.original.publicationDate} />,
    id: "publicationDate",
    header: tableSortHeader<BlogAdminNamespace, BlogAdminKeys>(
      "table.columns.publicationDate",
      "date",
      blogAdminNamespace,
    ),
    meta: tableSortMeta<BlogAdminNamespace, BlogAdminKeys>(
      "table.columns.publicationDate",
      "date",
      blogAdminNamespace,
    ),
    sortingFn: tableSortNoopFunction,
  },
  {
    cell: ({ row }) => {
      const count = row.original.totalCommentsCount ?? 0;
      return (
        <Link
          href={`/dashboard/blog/comments?postId=${row.original._id}`}
          variant="underline"
          size="sm"
        >
          {count}
        </Link>
      );
    },
    id: "comments",
    header: tableSortHeader<BlogAdminNamespace, BlogAdminKeys>(
      "table.columns.comments",
      "number",
      blogAdminNamespace,
    ),
    enableSorting: false,
  },
  {
    cell: ({ row }) => {
      if (!row.original.tags || row.original.tags.length === 0) {
        return null;
      }

      return (
        <div className="flex flex-wrap gap-1">
          {row.original.tags.slice(0, 3).map((tag) => (
            <span
              key={tag}
              className="rounded-md bg-secondary px-2 py-1 text-xs"
            >
              {tag}
            </span>
          ))}
          {row.original.tags.length > 3 && (
            <span className="px-2 py-1 text-xs text-muted-foreground">
              +{row.original.tags.length - 3}
            </span>
          )}
        </div>
      );
    },
    id: "tags",
    header: () => {
      const t = useI18n<BlogAdminNamespace, BlogAdminKeys>(blogAdminNamespace);
      return t("table.columns.tags");
    },
    enableSorting: false,
  },
  {
    id: "actions",
    cell: ({ row }) => (
      <CellAction blogPost={row.original} appId={row.original.appId} />
    ),
  },
];

export const blogPostSortOptions = getColumnSortOptions(columns);
