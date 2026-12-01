"use client";
import { useI18n } from "@hacado/i18n/client";
import { Asset } from "@hacado/types/assets";
import { AssetPreview } from "@hacado/ui-admin/asset-preview";
import {
  CustomerName,
  getColumnSortOptions,
  TableDateTime,
  tableSortHeader,
  tableSortMeta,
  tableSortNoopFunction,
} from "@hacado/ui-admin/data-table";
import { Badge } from "@hacado/ui/badge";
import { Checkbox } from "@hacado/ui/checkbox";
import { Link } from "@hacado/ui/link";
import {
  TooltipResponsive,
  TooltipResponsiveContent,
  TooltipResponsiveTrigger,
} from "@hacado/ui/tooltip-responsive";
import { humanFileSize, isPublicAssetPath } from "@hacado/utils/file";
import { ColumnDef } from "@tanstack/react-table";
import { CellAction } from "./cell-action";

const shortenFilename = (filename: string, maxLength = 20): string => {
  const dotIndex = filename.lastIndexOf(".");
  if (dotIndex <= 0 || filename.length <= maxLength) return filename;

  const name = filename.slice(0, dotIndex);
  const ext = filename.slice(dotIndex);
  const availableLength = maxLength - ext.length;

  if (availableLength <= 3) {
    // Not enough room for ellipsis and meaningful name parts
    return filename.slice(0, maxLength);
  }

  const charsToShow = availableLength - 1; // 1 for ellipsis
  const frontChars = Math.ceil(charsToShow / 2);
  const backChars = Math.floor(charsToShow / 2);

  const shortName = name.slice(0, frontChars) + "…" + name.slice(-backChars);
  return shortName + ext;
};

export const columns: ColumnDef<Asset>[] = [
  {
    id: "select",
    header: ({ table }) => {
      const t = useI18n("admin");
      return (
        <Checkbox
          checked={table.getIsAllPageRowsSelected()}
          onCheckedChange={(value) => table.toggleAllPageRowsSelected(!!value)}
          aria-label={t("assets.table.actions.selectAll")}
        />
      );
    },
    cell: ({ row }) => {
      const t = useI18n("admin");
      return (
        <Checkbox
          checked={row.getIsSelected()}
          onCheckedChange={(value) => row.toggleSelected(!!value)}
          aria-label={t("assets.table.actions.selectRow")}
        />
      );
    },
    enableSorting: false,
    enableHiding: false,
  },
  {
    id: "preview",
    header: () => {
      const t = useI18n("admin");
      return t("assets.table.columns.preview");
    },
    enableSorting: false,
    cell: ({ row }) => <AssetPreview asset={row.original} />,
    accessorFn: () => "",
  },
  {
    id: "filename",
    cell: ({ row }) => (
      <TooltipResponsive>
        <TooltipResponsiveTrigger>
          <span className="text-primary underline decoration-dashed underline-offset-2">
            {shortenFilename(
              row.original.filename?.substring(
                row.original.filename.lastIndexOf("/") + 1,
              ),
            )}
          </span>
        </TooltipResponsiveTrigger>
        <TooltipResponsiveContent>
          {row.original.filename}
        </TooltipResponsiveContent>
      </TooltipResponsive>
    ),
    header: tableSortHeader("assets.table.columns.fileName", "string", "admin"),
    meta: tableSortMeta("assets.table.columns.fileName", "string", "admin"),
    accessorFn: (asset) => asset.filename,
    sortingFn: tableSortNoopFunction,
  },
  {
    id: "visibility",
    header: () => {
      const t = useI18n("admin");
      return t("assets.table.columns.visibility");
    },
    enableSorting: false,
    cell: ({ row }) => {
      const t = useI18n("admin");
      const isPublic = isPublicAssetPath(row.original.filename);
      return (
        <Badge variant={isPublic ? "secondary" : "outline"}>
          {isPublic
            ? t("assets.table.filters.public")
            : t("assets.table.filters.private")}
        </Badge>
      );
    },
    accessorFn: (asset) => asset.filename,
  },
  {
    id: "mimeType",
    header: tableSortHeader("assets.table.columns.fileType", "string", "admin"),
    meta: tableSortMeta("assets.table.columns.fileType", "string", "admin"),
    accessorFn: (asset) => asset.mimeType,
    sortingFn: tableSortNoopFunction,
  },
  {
    id: "size",
    header: tableSortHeader("assets.table.columns.fileSize", "number", "admin"),
    meta: tableSortMeta("assets.table.columns.fileSize", "number", "admin"),
    accessorFn: (asset) => humanFileSize(asset.size),
    sortingFn: tableSortNoopFunction,
  },
  {
    accessorFn: (asset) => asset.description || "",
    id: "description",
    header: tableSortHeader(
      "assets.table.columns.description",
      "string",
      "admin",
    ),
    meta: tableSortMeta("assets.table.columns.description", "string", "admin"),
    sortingFn: tableSortNoopFunction,
  },
  {
    cell: ({ row }) =>
      row.original.appointment ? (
        <Link
          href={`/dashboard/appointments/${row.original.appointmentId}`}
          variant="underline"
          size="sm"
        >
          {row.original.appointment.service.name}
        </Link>
      ) : null,
    id: "appointment.service.name",
    header: tableSortHeader(
      "assets.table.columns.appointment",
      "string",
      "admin",
    ),
    meta: tableSortMeta("assets.table.columns.appointment", "string", "admin"),
    sortingFn: tableSortNoopFunction,
  },
  {
    cell: ({ row }) =>
      row.original.customer ? (
        <Link
          href={`/dashboard/customers/${row.original.customer?._id}`}
          variant="underline"
          size="sm"
        >
          <CustomerName customer={row.original.customer} />
        </Link>
      ) : null,
    id: "customer.name",
    header: tableSortHeader("assets.table.columns.customer", "string", "admin"),
    meta: tableSortMeta("assets.table.columns.customer", "string", "admin"),
    sortingFn: tableSortNoopFunction,
  },
  {
    cell: ({ row }) => <TableDateTime value={row.original.uploadedAt} />,
    id: "uploadedAt",
    header: tableSortHeader("assets.table.columns.uploadTime", "date", "admin"),
    meta: tableSortMeta("assets.table.columns.uploadTime", "date", "admin"),
    sortingFn: tableSortNoopFunction,
  },
  {
    id: "actions",
    cell: ({ row }) => <CellAction asset={row.original} />,
  },
];

export const assetSortOptions = getColumnSortOptions(columns);
