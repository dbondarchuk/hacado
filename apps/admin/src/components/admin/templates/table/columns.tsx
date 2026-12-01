"use client";
import { useI18n } from "@hacado/i18n/client";
import { TemplateListModel } from "@hacado/types/templates";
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

export const columns: ColumnDef<TemplateListModel>[] = [
  {
    id: "select",
    header: ({ table }) => {
      const t = useI18n("admin");
      return (
        <Checkbox
          checked={table.getIsAllPageRowsSelected()}
          onCheckedChange={(value) => table.toggleAllPageRowsSelected(!!value)}
          aria-label={t("common.selectAll")}
        />
      );
    },
    cell: ({ row }) => {
      const t = useI18n("admin");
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
        variant="underline"
        size="sm"
        href={`/dashboard/templates/${row.original._id}`}
      >
        {row.original.name}
      </Link>
    ),
    id: "name",
    header: tableSortHeader("templates.table.columns.name", "string", "admin"),
    meta: tableSortMeta("templates.table.columns.name", "string", "admin"),
    sortingFn: tableSortNoopFunction,
  },
  {
    cell: ({ row }) => {
      const t = useI18n("admin");
      return t(`common.labels.channel.${row.original.type}`);
    },
    id: "type",
    header: tableSortHeader("templates.table.columns.type", "string", "admin"),
    meta: tableSortMeta("templates.table.columns.type", "string", "admin"),
    sortingFn: tableSortNoopFunction,
  },
  {
    cell: ({ row }) => <TableDateTime value={row.original.updatedAt} />,
    id: "updatedAt",
    header: tableSortHeader(
      "templates.table.columns.updatedAt",
      "date",
      "admin",
    ),
    meta: tableSortMeta("templates.table.columns.updatedAt", "date", "admin"),
    sortingFn: tableSortNoopFunction,
  },
  {
    id: "actions",
    cell: ({ row }) => <CellAction template={row.original} />,
  },
];

export const templateSortOptions = getColumnSortOptions(columns);
