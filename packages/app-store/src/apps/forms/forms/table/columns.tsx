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
import { Lock } from "lucide-react";
import { FormListModel } from "../../models";
import {
  FormsAdminKeys,
  FormsAdminNamespace,
  formsAdminNamespace,
} from "../../translations/types";
import { CellAction } from "./cell-action";

export type FormsTableRow = FormListModel & { appId: string };

export const columns: ColumnDef<FormsTableRow>[] = [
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
        href={`/dashboard/forms/edit?id=${row.original._id}`}
        variant="underline"
        size="sm"
        className={
          row.original.isArchived
            ? "flex items-center gap-1.5 text-muted-foreground"
            : ""
        }
      >
        {row.original.isArchived ? (
          <>
            <Lock className="size-3.5" />
            {row.original.name}
          </>
        ) : (
          row.original.name
        )}
      </Link>
    ),
    id: "name",
    header: tableSortHeader<FormsAdminNamespace, FormsAdminKeys>(
      "forms.table.columns.name",
      "string",
      formsAdminNamespace,
    ),
    meta: tableSortMeta<FormsAdminNamespace, FormsAdminKeys>(
      "forms.table.columns.name",
      "string",
      formsAdminNamespace,
    ),
    sortingFn: tableSortNoopFunction,
  },
  {
    cell: ({ row }) => (
      <Link
        href={`/dashboard/forms/responses?formId=${row.original._id}`}
        variant="underline"
        size="sm"
      >
        {row.original.responsesCount || 0}
      </Link>
    ),
    id: "responsesCount",
    header: tableSortHeader<FormsAdminNamespace, FormsAdminKeys>(
      "forms.table.columns.responsesCount",
      "number",
      formsAdminNamespace,
    ),
    enableSorting: false,
  },
  {
    cell: ({ row }) => {
      const t = useI18n<FormsAdminNamespace, FormsAdminKeys>(
        formsAdminNamespace,
      );

      return (
        <Link
          href={`/dashboard/forms/responses?formId=${row.original._id}`}
          variant="underline"
          size="sm"
        >
          {row.original.lastResponse ? (
            <TableDateTime value={row.original.lastResponse} />
          ) : (
            t("forms.table.columns.noResponses")
          )}
        </Link>
      );
    },
    id: "lastResponse",
    header: tableSortHeader<FormsAdminNamespace, FormsAdminKeys>(
      "forms.table.columns.lastResponse",
      "date",
      formsAdminNamespace,
    ),
    meta: tableSortMeta<FormsAdminNamespace, FormsAdminKeys>(
      "forms.table.columns.lastResponse",
      "date",
      formsAdminNamespace,
    ),
    sortingFn: tableSortNoopFunction,
  },
  {
    cell: ({ row }) => <TableDateTime value={row.original.createdAt} />,
    id: "createdAt",
    header: tableSortHeader<FormsAdminNamespace, FormsAdminKeys>(
      "forms.table.columns.createdAt",
      "date",
      formsAdminNamespace,
    ),
    meta: tableSortMeta<FormsAdminNamespace, FormsAdminKeys>(
      "forms.table.columns.createdAt",
      "date",
      formsAdminNamespace,
    ),
    sortingFn: tableSortNoopFunction,
  },
  {
    id: "actions",
    cell: ({ row }) => (
      <CellAction form={row.original} appId={row.original.appId} />
    ),
  },
];

export const formSortOptions = getColumnSortOptions(columns);
