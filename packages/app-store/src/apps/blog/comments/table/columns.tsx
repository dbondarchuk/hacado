"use client";

import { useI18n } from "@hacado/i18n/client";
import {
  getColumnSortOptions,
  TableDateTime,
  tableSortHeader,
  tableSortMeta,
  tableSortNoopFunction,
} from "@hacado/ui-admin/data-table";
import { Badge } from "@hacado/ui/badge";
import { Button } from "@hacado/ui/button";
import { Checkbox } from "@hacado/ui/checkbox";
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
import { ColumnDef } from "@tanstack/react-table";
import { BlogCommentListItem } from "../../models";
import {
  BlogAdminKeys,
  BlogAdminNamespace,
  blogAdminNamespace,
} from "../../translations/types";
import { CellAction } from "./cell-action";

const bodyPreview = (body: string, maxLen = 80) =>
  body.length > maxLen ? `${body.slice(0, maxLen)}…` : body;

const StatusCell: React.FC<{ status: BlogCommentListItem["status"] }> = ({
  status,
}) => {
  const t = useI18n<BlogAdminNamespace, BlogAdminKeys>(blogAdminNamespace);
  return (
    <Badge variant={status === "approved" ? "default" : "secondary"}>
      {t(`comments.status.${status}` satisfies BlogAdminKeys)}
    </Badge>
  );
};

export type CommentsTableRow = BlogCommentListItem & { appId: string };

export const columns: ColumnDef<CommentsTableRow>[] = [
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
    id: "postTitle",
    accessorKey: "postTitle",
    header: tableSortHeader(
      "comments.table.columns.post" satisfies BlogAdminKeys,
      "string",
      blogAdminNamespace,
    ),
    meta: tableSortMeta(
      "comments.table.columns.post" satisfies BlogAdminKeys,
      "string",
      blogAdminNamespace,
    ),
    cell: ({ row }) => (
      <Link
        href={`/dashboard/blog/edit?id=${row.original.postId}`}
        variant="underline"
        size="sm"
      >
        {row.original.postTitle ?? row.original.postId}
      </Link>
    ),
    sortingFn: tableSortNoopFunction,
  },
  {
    id: "authorName",
    accessorKey: "authorName",
    header: tableSortHeader(
      "comments.table.columns.authorName" satisfies BlogAdminKeys,
      "string",
      blogAdminNamespace,
    ),
    meta: tableSortMeta(
      "comments.table.columns.authorName" satisfies BlogAdminKeys,
      "string",
      blogAdminNamespace,
    ),
    sortingFn: tableSortNoopFunction,
  },
  {
    id: "authorEmail",
    accessorKey: "authorEmail",
    header: tableSortHeader(
      "comments.table.columns.authorEmail" satisfies BlogAdminKeys,
      "string",
      blogAdminNamespace,
    ),
    meta: tableSortMeta(
      "comments.table.columns.authorEmail" satisfies BlogAdminKeys,
      "string",
      blogAdminNamespace,
    ),
    sortingFn: tableSortNoopFunction,
  },
  {
    id: "body",
    accessorKey: "body",
    header: tableSortHeader(
      "comments.table.columns.body.label" satisfies BlogAdminKeys,
      "string",
      blogAdminNamespace,
    ),
    enableSorting: false,
    cell: ({ row }) => {
      const tUi = useI18n("ui");
      const tAdmin = useI18n<BlogAdminNamespace, BlogAdminKeys>(
        blogAdminNamespace,
      );

      return (
        <Dialog>
          <DialogTrigger>
            <span className="block max-w-[240px] truncate text-muted-foreground">
              {bodyPreview(row.original.body)}
            </span>
          </DialogTrigger>
          <DialogContent className="flex max-h-[85vh] flex-col sm:max-w-[80%]">
            <DialogHeader>
              <DialogTitle>
                {tAdmin("comments.table.columns.body.dialogTitle")}
              </DialogTitle>
            </DialogHeader>
            <div className="min-h-0 w-full flex-1 overflow-auto whitespace-pre-wrap">
              {row.original.body}
            </div>
            <DialogFooter>
              <DialogClose asChild>
                <Button variant="secondary">{tUi("dialog.close")}</Button>
              </DialogClose>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      );
    },
  },
  {
    id: "status",
    accessorKey: "status",
    header: tableSortHeader(
      "comments.table.columns.status" satisfies BlogAdminKeys,
      "string",
      blogAdminNamespace,
    ),
    meta: tableSortMeta(
      "comments.table.columns.status" satisfies BlogAdminKeys,
      "string",
      blogAdminNamespace,
    ),
    cell: ({ row }) => <StatusCell status={row.original.status} />,
    sortingFn: tableSortNoopFunction,
  },
  {
    id: "createdAt",
    accessorKey: "createdAt",
    header: tableSortHeader(
      "comments.table.columns.createdAt" satisfies BlogAdminKeys,
      "date",
      blogAdminNamespace,
    ),
    meta: tableSortMeta(
      "comments.table.columns.createdAt" satisfies BlogAdminKeys,
      "date",
      blogAdminNamespace,
    ),
    cell: ({ row }) => <TableDateTime value={row.original.createdAt} />,
    sortingFn: tableSortNoopFunction,
  },
  {
    id: "actions",
    cell: ({ row }) => (
      <CellAction comment={row.original} appId={row.original.appId} />
    ),
  },
];

export const blogCommentSortOptions = getColumnSortOptions(columns);
