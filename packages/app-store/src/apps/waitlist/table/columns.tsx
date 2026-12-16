"use client";
import { useI18n } from "@hacado/i18n/client";
import {
  CustomerName,
  getColumnSortOptions,
  MemberName,
  sortableColumnFields,
  TableDateTime,
} from "@hacado/ui-admin/data-table";
import { Button } from "@hacado/ui/button";
import { Checkbox } from "@hacado/ui/checkbox";
import { useTimeZone } from "@hacado/ui/context";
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
import { CalendarPlus } from "lucide-react";
import { DateTime } from "luxon";
import { WaitlistStatus } from "../models";
import {
  WaitlistAdminKeys,
  WaitlistAdminNamespace,
  waitlistAdminNamespace,
} from "../translations/types";
import { WaitlistDate } from "../views/components/waitlist-date";
import { CellAction } from "./cell-action";
import { WaitlistRowOffers, WaitlistTableRow } from "./row-offers";

export const columns: ColumnDef<WaitlistTableRow>[] = [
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
        href={`/dashboard/catalog/services/${row.original.optionId}`}
        variant="underline"
        size="sm"
      >
        {row.original.service?.name}
      </Link>
    ),
    id: "service.name",
    ...sortableColumnFields<WaitlistAdminNamespace, WaitlistAdminKeys>(
      "table.columns.option",
      "string",
      waitlistAdminNamespace,
    ),
  },
  {
    cell: ({ row }) => (
      <Link
        href={`/dashboard/customers/${row.original.customerId}`}
        variant="underline"
        size="sm"
      >
        <CustomerName
          customer={row.original.customer ?? { name: row.original.name }}
        />
      </Link>
    ),
    id: "customer.name",
    ...sortableColumnFields<WaitlistAdminNamespace, WaitlistAdminKeys>(
      "table.columns.customer",
      "string",
      waitlistAdminNamespace,
    ),
  },
  {
    cell: ({ row }) => <MemberName member={row.original.member} />,
    id: "member.name",
    ...sortableColumnFields<WaitlistAdminNamespace, WaitlistAdminKeys>(
      "table.columns.member",
      "string",
      waitlistAdminNamespace,
    ),
  },
  {
    cell: ({ row }) => {
      const t = useI18n<WaitlistAdminNamespace, WaitlistAdminKeys>(
        "app_waitlist_admin",
      );

      let status = row.original.status as WaitlistStatus | "expired";
      const timeZone = useTimeZone();
      const now = DateTime.now().setZone(timeZone).startOf("day");
      if (
        row.original.status === "active" &&
        row.original.dates?.length &&
        row.original.dates.every(
          (date) => DateTime.fromISO(date.date).setZone(timeZone) < now,
        )
      ) {
        status = "expired";
      }

      return t(`statuses.${status}`);
    },
    id: "status",
    ...sortableColumnFields<WaitlistAdminNamespace, WaitlistAdminKeys>(
      "table.columns.status",
      "string",
      waitlistAdminNamespace,
    ),
  },
  {
    cell: ({ row }) => <TableDateTime value={row.original.createdAt} />,
    id: "createdAt",
    ...sortableColumnFields<WaitlistAdminNamespace, WaitlistAdminKeys>(
      "table.columns.createdAt",
      "date",
      waitlistAdminNamespace,
    ),
  },
  {
    cell: ({ row }) => {
      const t = useI18n<WaitlistAdminNamespace, WaitlistAdminKeys>(
        "app_waitlist_admin",
      );

      return (
        <div className="min-w-56 max-w-sm">
          {row.original.asSoonAsPossible ? (
            t("view.asSoonAsPossible")
          ) : (
            <WaitlistDate entry={row.original} />
          )}
          <WaitlistRowOffers entry={row.original} buttonClassName="w-full" />
        </div>
      );
    },
    id: "dateAndTime",
    header: () => {
      const t = useI18n<WaitlistAdminNamespace, WaitlistAdminKeys>(
        "app_waitlist_admin",
      );

      return t("table.columns.dateAndTime");
    },
    enableSorting: false,
  },
  {
    header: () => {
      const t = useI18n<WaitlistAdminNamespace, WaitlistAdminKeys>(
        "app_waitlist_admin",
      );

      return t("table.columns.note");
    },
    cell: ({ row }) => {
      const t = useI18n<WaitlistAdminNamespace, WaitlistAdminKeys>(
        "app_waitlist_admin",
      );

      if (!row.original.note) return null;
      if (row.original.note.length <= 50) {
        return <div className="whitespace-pre-wrap">{row.original.note}</div>;
      }

      return (
        <div className="flex flex-col gap-1">
          <div className="whitespace-pre-wrap">
            {row.original.note.substring(0, 50)}...
          </div>
          <Dialog>
            <DialogTrigger asChild>
              <Button variant="link-dashed" size="sm">
                {t("table.actions.viewNote")}
              </Button>
            </DialogTrigger>
            <DialogContent className="sm:max-w-[80%] flex flex-col max-h-[100%]">
              <DialogHeader>
                <DialogTitle className="w-full flex flex-row justify-between items-center mt-2">
                  {t("table.columns.note")}
                </DialogTitle>
              </DialogHeader>
              <div className="flex-1 w-full overflow-auto whitespace-pre-wrap">
                {row.original.note}
              </div>
              <DialogFooter className="flex-row !justify-between gap-2">
                <DialogClose asChild>
                  <Button variant="secondary">
                    {t("table.actions.close")}
                  </Button>
                </DialogClose>
              </DialogFooter>
            </DialogContent>
          </Dialog>
        </div>
      );
    },
    id: "note",
    enableSorting: false,
  },
  {
    cell: ({ row }) => {
      const t = useI18n<WaitlistAdminNamespace, WaitlistAdminKeys>(
        "app_waitlist_admin",
      );

      return (
        <Link
          href={`/dashboard/waitlist/appointment/new?id=${row.original._id}`}
          variant="primary"
          size="sm"
          button
        >
          <CalendarPlus /> {t("table.actions.createAppointment")}
        </Link>
      );
    },
    id: "createAppointment",
    enableSorting: false,
  },
  {
    id: "actions",
    cell: ({ row }) => (
      <CellAction waitlistEntry={row.original} appId={row.original.appId} />
    ),
    enableSorting: false,
  },
];

export const waitlistSortOptions = getColumnSortOptions(columns);
