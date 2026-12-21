"use client";

import { useI18n } from "@hacado/i18n/client";
import { useAuth } from "@hacado/ui-admin/context";
import {
  CustomerName,
  getColumnSortOptions,
  TableDateTime,
  tableSortHeader,
  tableSortMeta,
  tableSortNoopFunction,
} from "@hacado/ui-admin/data-table";
import { Button } from "@hacado/ui/button";
import { Checkbox } from "@hacado/ui/checkbox";
import { Link } from "@hacado/ui/link";
import { hasPermission } from "@hacado/utils/permissions";
import { ColumnDef } from "@tanstack/react-table";
import React from "react";
import { FormResponseListModel, FormResponseModel } from "../../models";
import {
  FormsAdminKeys,
  FormsAdminNamespace,
  formsAdminNamespace,
} from "../../translations/types";
import { CellAction } from "./cell-action";
import { ResponsePreviewDialog } from "./response-preview-dialog";

function answersPreview(
  answers: FormResponseModel["answers"],
  maxLen = 80,
): string {
  const parts = answers.slice(0, 3).map((a) => {
    const v = Array.isArray(a.value)
      ? a.value.join(", ")
      : a.value === null || a.value === undefined
        ? ""
        : String(a.value);

    return `${a.label}: ${v}`;
  });

  const s = parts.join(" · ");
  return s.length > maxLen ? `${s.slice(0, maxLen)}…` : s;
}

const AnswersPreviewCell: React.FC<{ response: ResponsesTableRow }> = ({
  response,
}) => {
  const [previewOpen, setPreviewOpen] = React.useState(false);
  const t = useI18n<FormsAdminNamespace, FormsAdminKeys>(formsAdminNamespace);
  return (
    <>
      <Button
        variant="link-dashed"
        size="sm"
        onClick={() => setPreviewOpen(true)}
        className="block max-w-[240px] truncate text-left text-muted-foreground focus:outline-none"
        title={t("responses.table.columns.previewTitle")}
      >
        {answersPreview(response.answers)}
      </Button>
      <ResponsePreviewDialog
        open={previewOpen}
        onOpenChange={setPreviewOpen}
        response={response}
      />
    </>
  );
};

export type ResponsesTableRow = FormResponseListModel & { appId: string };
export type ResponseTableRow = ResponsesTableRow;

const FormNameCell: React.FC<{ response: ResponsesTableRow }> = ({
  response,
}) => {
  const { user } = useAuth();
  const name = response.formName ?? response.formId;
  return hasPermission(user, "page", "update") ? (
    <Link
      href={`/dashboard/forms/edit?id=${response.formId}`}
      variant="underline"
      size="sm"
    >
      {name}
    </Link>
  ) : (
    <span>{name}</span>
  );
};

export const columns: ColumnDef<ResponsesTableRow>[] = [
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
    cell: ({ row }) => <FormNameCell response={row.original} />,
    id: "formName",
    header: tableSortHeader<FormsAdminNamespace, FormsAdminKeys>(
      "responses.table.columns.form",
      "string",
      formsAdminNamespace,
    ),
    meta: tableSortMeta<FormsAdminNamespace, FormsAdminKeys>(
      "responses.table.columns.form",
      "string",
      formsAdminNamespace,
    ),
    sortingFn: tableSortNoopFunction,
  },
  {
    cell: ({ row }) => <AnswersPreviewCell response={row.original} />,
    id: "answersPreview",
    header: tableSortHeader<FormsAdminNamespace, FormsAdminKeys>(
      "responses.table.columns.answersPreview",
      "string",
      formsAdminNamespace,
    ),
    enableSorting: false,
  },
  {
    cell: ({ row }) =>
      row.original.customer ? (
        <Link
          href={`/dashboard/customers/${row.original.customerId}`}
          variant="underline"
          size="sm"
        >
          <CustomerName customer={row.original.customer} />
        </Link>
      ) : (
        <span className="text-muted-foreground">-</span>
      ),
    id: "customerId",
    header: tableSortHeader<FormsAdminNamespace, FormsAdminKeys>(
      "responses.table.columns.customer",
      "string",
      formsAdminNamespace,
    ),
    meta: tableSortMeta<FormsAdminNamespace, FormsAdminKeys>(
      "responses.table.columns.customer",
      "string",
      formsAdminNamespace,
    ),
    sortingFn: tableSortNoopFunction,
  },
  {
    cell: ({ row }) => <TableDateTime value={row.original.createdAt} />,
    id: "createdAt",
    header: tableSortHeader<FormsAdminNamespace, FormsAdminKeys>(
      "responses.table.columns.createdAt",
      "date",
      formsAdminNamespace,
    ),
    meta: tableSortMeta<FormsAdminNamespace, FormsAdminKeys>(
      "responses.table.columns.createdAt",
      "date",
      formsAdminNamespace,
    ),
    sortingFn: tableSortNoopFunction,
  },
  {
    id: "actions",
    cell: ({ row }) => (
      <CellAction response={row.original} appId={row.original.appId} />
    ),
  },
];

export const responseSortOptions = getColumnSortOptions(columns);
