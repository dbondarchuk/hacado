"use client";
import { useI18n } from "@hacado/i18n/client";
import { Discount } from "@hacado/types/booking";
import {
  getColumnSortOptions,
  TableDateTime,
  tableSortHeader,
  tableSortMeta,
  tableSortNoopFunction,
} from "@hacado/ui-admin/data-table";
import { Checkbox } from "@hacado/ui/checkbox";
import { useCurrencyFormat } from "@hacado/ui/context";
import { Link } from "@hacado/ui/link";
import { ColumnDef } from "@tanstack/react-table";
import { CellAction } from "./cell-action";

export const columns: ColumnDef<
  Discount & {
    usedCount: number;
  }
>[] = [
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
        href={`/dashboard/catalog/discounts/${row.original._id}`}
        variant="underline"
        size="sm"
      >
        {row.original.name}
      </Link>
    ),
    id: "name",
    header: tableSortHeader(
      "catalog.discounts.table.columns.name",
      "string",
      "admin",
    ),
    meta: tableSortMeta(
      "catalog.discounts.table.columns.name",
      "string",
      "admin",
    ),
    sortingFn: tableSortNoopFunction,
  },
  {
    accessorFn: (discount) => discount.codes?.join(", "),
    id: "codes",
    header: () => {
      const t = useI18n("admin");
      return t("catalog.discounts.table.columns.codes");
    },
    sortingFn: tableSortNoopFunction,
  },
  {
    cell: ({ row }) => {
      const t = useI18n("admin");
      return t(`common.labels.discountType.${row.original.type}`);
    },
    id: "type",
    header: tableSortHeader(
      "catalog.discounts.table.columns.type",
      "string",
      "admin",
    ),
    meta: tableSortMeta(
      "catalog.discounts.table.columns.type",
      "string",
      "admin",
    ),
    sortingFn: tableSortNoopFunction,
  },
  {
    cell: ({ row }) => {
      const currencyFormat = useCurrencyFormat();
      const discount = row.original;
      return discount.type === "amount"
        ? currencyFormat(discount.value)
        : `${discount.value}%`;
    },
    id: "value",
    header: tableSortHeader(
      "catalog.discounts.table.columns.value",
      "string",
      "admin",
    ),
    meta: tableSortMeta(
      "catalog.discounts.table.columns.value",
      "string",
      "admin",
    ),
    sortingFn: tableSortNoopFunction,
  },
  {
    cell: ({ row }) => {
      const t = useI18n("admin");
      return row.original.enabled
        ? t("common.labels.discountStatus.active")
        : t("common.labels.discountStatus.disabled");
    },
    id: "enabled",
    header: tableSortHeader(
      "catalog.discounts.table.columns.enabled",
      "default",
      "admin",
    ),
    meta: tableSortMeta(
      "catalog.discounts.table.columns.enabled",
      "default",
      "admin",
    ),
    sortingFn: tableSortNoopFunction,
  },
  {
    cell: ({ row }) => (
      <TableDateTime value={row.original.startDate} empty="" />
    ),
    id: "startDate",
    header: tableSortHeader(
      "catalog.discounts.table.columns.startDate",
      "date",
      "admin",
    ),
    meta: tableSortMeta(
      "catalog.discounts.table.columns.startDate",
      "date",
      "admin",
    ),
    sortingFn: tableSortNoopFunction,
  },
  {
    cell: ({ row }) => <TableDateTime value={row.original.endDate} empty="" />,
    id: "endDate",
    header: tableSortHeader(
      "catalog.discounts.table.columns.endDate",
      "date",
      "admin",
    ),
    meta: tableSortMeta(
      "catalog.discounts.table.columns.endDate",
      "date",
      "admin",
    ),
    sortingFn: tableSortNoopFunction,
  },
  {
    cell: ({ row }) => (
      <Link
        href={`/dashboard/appointments?discount=${row.original._id}`}
        variant="underline"
        size="sm"
      >
        {row.original.usedCount || 0}
      </Link>
    ),
    id: "usedCount",
    header: tableSortHeader(
      "catalog.discounts.table.columns.usedCount",
      "number",
      "admin",
    ),
    meta: tableSortMeta(
      "catalog.discounts.table.columns.usedCount",
      "number",
      "admin",
    ),
    sortingFn: tableSortNoopFunction,
  },
  {
    cell: ({ row }) => <TableDateTime value={row.original.updatedAt} />,
    id: "updatedAt",
    header: tableSortHeader(
      "catalog.discounts.table.columns.updatedAt",
      "date",
      "admin",
    ),
    meta: tableSortMeta(
      "catalog.discounts.table.columns.updatedAt",
      "date",
      "admin",
    ),
    sortingFn: tableSortNoopFunction,
  },
  {
    id: "actions",
    cell: ({ row }) => <CellAction discount={row.original} />,
  },
];

export const discountSortOptions = getColumnSortOptions(columns);
