"use client";
import { useI18n } from "@hacado/i18n/client";
import { AppointmentAddon } from "@hacado/types/booking";
import { IdName } from "@hacado/types/services";
import {
  getColumnSortOptions,
  TableDateTime,
  tableSortHeader,
  tableSortMeta,
  tableSortNoopFunction,
} from "@hacado/ui-admin/data-table";
import { Button } from "@hacado/ui/button";
import { Checkbox } from "@hacado/ui/checkbox";
import { Link } from "@hacado/ui/link";
import {
  ResponsiveDialog as Dialog,
  ResponsiveDialogClose as DialogClose,
  ResponsiveDialogContent as DialogContent,
  ResponsiveDialogFooter as DialogFooter,
  ResponsiveDialogTitle as DialogTitle,
  ResponsiveDialogTrigger as DialogTrigger,
} from "@hacado/ui/responsive-dialog";
import { ScrollArea } from "@hacado/ui/scroll-area";
import { ColumnDef } from "@tanstack/react-table";
import { CellAction } from "./cell-action";

export const columns: ColumnDef<
  AppointmentAddon & {
    options?: IdName[];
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
        href={`/dashboard/catalog/addons/${row.original._id}`}
        variant="underline"
        size="sm"
      >
        {row.original.name}
      </Link>
    ),
    id: "name",
    header: tableSortHeader(
      "catalog.addons.table.columns.name",
      "string",
      "admin",
    ),
    meta: tableSortMeta("catalog.addons.table.columns.name", "string", "admin"),
    sortingFn: tableSortNoopFunction,
  },
  {
    cell: ({ row }) => <TableDateTime value={row.original.updatedAt} />,
    id: "updatedAt",
    header: tableSortHeader(
      "catalog.addons.table.columns.updatedAt",
      "date",
      "admin",
    ),
    meta: tableSortMeta(
      "catalog.addons.table.columns.updatedAt",
      "date",
      "admin",
    ),
    sortingFn: tableSortNoopFunction,
  },
  {
    cell: ({ row }) => {
      const t = useI18n("admin");
      return row.original.options?.length ? (
        <Dialog>
          <DialogTrigger asChild>
            <Button variant="link-dashed" size="sm">
              {row.original.options.length}
            </Button>
          </DialogTrigger>
          <DialogContent>
            <DialogTitle>
              {t("catalog.addons.table.columns.optionsInDialog", {
                name: row.original.name,
              })}
            </DialogTitle>
            <ScrollArea className="max-h-64">
              <ul>
                {row.original.options.map((option) => (
                  <li key={option._id}>
                    <Link
                      href={`/dashboard/catalog/services/${option._id}`}
                      variant="underline"
                      size="sm"
                    >
                      {option.name}
                    </Link>
                  </li>
                ))}
              </ul>
            </ScrollArea>
            <DialogFooter>
              <DialogClose asChild>
                <Button type="button" variant="secondary">
                  {t("common.buttons.close")}
                </Button>
              </DialogClose>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      ) : (
        <Button variant="link" size="sm" disabled>
          0
        </Button>
      );
    },
    id: "options",
    header: tableSortHeader(
      "catalog.addons.table.columns.options",
      "number",
      "admin",
    ),
    meta: tableSortMeta(
      "catalog.addons.table.columns.options",
      "number",
      "admin",
    ),
  },
  {
    id: "actions",
    cell: ({ row }) => <CellAction addon={row.original} />,
  },
];

export const addonSortOptions = getColumnSortOptions(columns);
