"use client";
import { useI18n } from "@hacado/i18n/client";
import { Page } from "@hacado/types/pages";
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
import { CellAction } from "./cell-action";

export const columns: ColumnDef<Page>[] = [
  {
    id: "select",
    header: ({ table }) => {
      const t = useI18n("admin");
      return (
        <Checkbox
          checked={table.getIsAllPageRowsSelected()}
          onCheckedChange={(value) => table.toggleAllPageRowsSelected(!!value)}
          aria-label={t("pages.table.actions.selectAll")}
        />
      );
    },
    cell: ({ row }) => {
      const t = useI18n("admin");
      return (
        <Checkbox
          checked={row.getIsSelected()}
          disabled={row.original.slug === "home"}
          onCheckedChange={(value) => row.toggleSelected(!!value)}
          aria-label={t("pages.table.actions.selectRow")}
        />
      );
    },
    enableSorting: false,
    enableHiding: false,
  },
  {
    cell: ({ row }) => {
      return (
        <Link
          href={`/dashboard/pages/${row.original._id}`}
          variant="underline"
          size="sm"
        >
          {row.original.title}
        </Link>
      );
    },
    id: "title",
    header: tableSortHeader("pages.table.columns.title", "string", "admin"),
    meta: tableSortMeta("pages.table.columns.title", "string", "admin"),
    sortingFn: tableSortNoopFunction,
  },
  {
    accessorFn: (page) => page.slug,
    id: "slug",
    header: tableSortHeader("pages.table.columns.slug", "string", "admin"),
    meta: tableSortMeta("pages.table.columns.slug", "string", "admin"),
    sortingFn: tableSortNoopFunction,
  },
  {
    cell: ({ row }) => {
      const t = useI18n("admin");
      return row.original.published
        ? t("pages.table.filters.published")
        : t("pages.table.filters.draft");
    },
    id: "published",
    header: tableSortHeader(
      "pages.table.columns.published",
      "default",
      "admin",
    ),
    meta: tableSortMeta("pages.table.columns.published", "default", "admin"),
    sortingFn: tableSortNoopFunction,
  },
  {
    cell: ({ row }) => <TableDateTime value={row.original.publishDate} />,
    id: "publishDate",
    header: tableSortHeader("pages.table.columns.publishDate", "date", "admin"),
    meta: tableSortMeta("pages.table.columns.publishDate", "date", "admin"),
    sortingFn: tableSortNoopFunction,
  },
  {
    cell: ({ row }) => <TableDateTime value={row.original.createdAt} />,
    id: "createdAt",
    header: tableSortHeader("pages.table.columns.createdAt", "date", "admin"),
    meta: tableSortMeta("pages.table.columns.createdAt", "date", "admin"),
    sortingFn: tableSortNoopFunction,
  },
  {
    cell: ({ row }) => <TableDateTime value={row.original.updatedAt} />,
    id: "updatedAt",
    header: tableSortHeader("pages.table.columns.updatedAt", "date", "admin"),
    meta: tableSortMeta("pages.table.columns.updatedAt", "date", "admin"),
    sortingFn: tableSortNoopFunction,
  },
  {
    header: ({ column }) => {
      const t = useI18n("admin");
      return t("pages.table.columns.tags");
    },
    id: "tags",
    enableSorting: false,
    cell: ({ row }) => {
      return row.original.tags?.join(", ") || "";
    },
  },
  {
    id: "actions",
    cell: ({ row }) => <CellAction page={row.original} />,
  },
];

export const pageSortOptions = getColumnSortOptions(columns);
