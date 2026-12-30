"use client";

import { appointmentsApi } from "@hacado/api-sdk/admin/appointments";
import { appointmentsSearchParams } from "@hacado/api-sdk/admin/search-params/appointments";
import type { I18nFn } from "@hacado/i18n";
import { useI18n, useLocale } from "@hacado/i18n/client";
import type { AdminKeys } from "@hacado/i18n/keys";
import {
  Appointment,
  AppointmentStatus,
  appointmentStatuses,
  AppointmentWithReferenceDateDistance,
} from "@hacado/types/booking";
import { Sort } from "@hacado/types/database";
import { DateRange } from "@hacado/types/general";
import { CustomerSelector } from "@hacado/ui-admin/customer-selector";
import { CustomerName, DataTableFilterBox } from "@hacado/ui-admin/data-table";
import { Button } from "@hacado/ui/button";
import { cn } from "@hacado/ui/cn";
import { useCurrencyFormat, useTimeZone } from "@hacado/ui/context";
import { CalendarDateRangePicker } from "@hacado/ui/date-range-picker";
import { Input } from "@hacado/ui/input";
import { RadioGroup, RadioGroupItem } from "@hacado/ui/radio-group";
import {
  ResponsiveDialog as Dialog,
  ResponsiveDialogContent as DialogContent,
  ResponsiveDialogDescription as DialogDescription,
  ResponsiveDialogFooter as DialogFooter,
  ResponsiveDialogHeader as DialogHeader,
  ResponsiveDialogTitle as DialogTitle,
} from "@hacado/ui/responsive-dialog";
import { ScrollArea } from "@hacado/ui/scroll-area";
import { Spinner } from "@hacado/ui/spinner";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@hacado/ui/table";
import { ArrowDown, ArrowUp, ChevronsUpDown } from "lucide-react";
import { DateTime } from "luxon";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ResponsiveFilterBar } from "../data-table";

const PAGE_SIZE = 10;
const DEFAULT_SORT: Sort = [{ id: "createdAt", desc: true }];
const REFERENCE_DATE_SORT: Sort = [
  { id: "referenceDateDistanceMs", desc: false },
];

const DEFAULT_STATUS = appointmentsSearchParams.status.defaultValue;
const DATE_COLUMN_CLASS = "w-44 whitespace-nowrap";
const RELATIVE_COLUMN_CLASS = "w-40 whitespace-nowrap";

function isSameRange(left?: DateRange, right?: DateRange) {
  const time = (value?: Date) => (value ? new Date(value).getTime() : null);

  return (
    time(left?.start) === time(right?.start) &&
    time(left?.end) === time(right?.end)
  );
}

function isDefaultStatus(status: AppointmentStatus[]) {
  return (
    status.length === DEFAULT_STATUS.length &&
    DEFAULT_STATUS.every((value) => status.includes(value))
  );
}

function getDefaultRange(referenceDate: Date, timeZone: string): DateRange {
  const center = DateTime.fromJSDate(new Date(referenceDate), {
    zone: timeZone,
  });

  return {
    start: center.minus({ days: 7 }).startOf("day").toJSDate(),
    end: center.plus({ days: 7 }).endOf("day").toJSDate(),
  };
}

function formatPaymentOffset(
  appointmentEndAt: Date | string,
  referenceDate: Date,
  timeZone: string,
  t: I18nFn<"admin">,
) {
  const end = DateTime.fromJSDate(new Date(appointmentEndAt), {
    zone: timeZone,
  });

  const payment = DateTime.fromJSDate(new Date(referenceDate), {
    zone: timeZone,
  });

  const diffMs = end.toMillis() - payment.toMillis();

  if (diffMs === 0) {
    return t("syncedPayments.assignDialog.paymentOffset.same");
  }

  const direction = diffMs < 0 ? "before" : "after";
  const totalHours = Math.floor(Math.abs(diffMs) / (3600 * 1000));
  const days = Math.floor(totalHours / 24);
  const hours = totalHours % 24;
  const keyBase =
    `syncedPayments.assignDialog.paymentOffset.${direction}` as const;

  if (days > 0 && hours > 0) {
    return t(`${keyBase}.daysHours` as AdminKeys, { days, hours });
  }

  if (days > 0) {
    return t(`${keyBase}.daysOnly` as AdminKeys, { days });
  }

  if (hours > 0) {
    return t(`${keyBase}.hoursOnly` as AdminKeys, { hours });
  }

  return t("syncedPayments.assignDialog.paymentOffset.same");
}

type AssignAppointmentDialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Payment transaction time used to seed the default appointment date range. */
  referenceDate?: Date;
  /** The appointment the payment is currently assigned to, if any. */
  currentAppointmentId?: string;
  /** Pre-filter (and optionally lock) appointments to this customer. */
  customerId?: string;
  /** When true with customerId, hide the customer selector. */
  lockCustomer?: boolean;
  onConfirm: (
    appointmentId: string,
    appointment: Appointment,
  ) => Promise<void> | void;
};

export const AssignAppointmentDialog = ({
  open,
  onOpenChange,
  referenceDate,
  currentAppointmentId,
  customerId: lockedCustomerId,
  lockCustomer = false,
  onConfirm,
}: AssignAppointmentDialogProps) => {
  const t = useI18n("admin");
  const locale = useLocale();
  const timeZone = useTimeZone();
  const currencyFormat = useCurrencyFormat();

  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [range, setRange] = useState<DateRange | undefined>();
  const [statusFilter, setStatusFilterState] =
    useState<AppointmentStatus[]>(DEFAULT_STATUS);

  const [customerId, setCustomerId] = useState<string | undefined>();
  const [sort, setSort] = useState<Sort>(DEFAULT_SORT);
  const [page, setPage] = useState(0);
  const [items, setItems] = useState<
    Appointment[] | AppointmentWithReferenceDateDistance[]
  >([]);

  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(false);
  const [selected, setSelected] = useState<string | undefined>();
  const [submitting, setSubmitting] = useState(false);
  const requestId = useRef(0);

  const setStatusFilter = useCallback(
    (
      value:
        | AppointmentStatus[]
        | ((old: AppointmentStatus[]) => AppointmentStatus[] | null)
        | null,
    ) => {
      setStatusFilterState((current) => {
        if (value === null) {
          return DEFAULT_STATUS;
        }

        if (typeof value === "function") {
          return value(current) ?? DEFAULT_STATUS;
        }

        return value.length > 0 ? value : DEFAULT_STATUS;
      });

      return Promise.resolve(new URLSearchParams());
    },
    [],
  );

  const defaultRange = useMemo(
    () =>
      referenceDate ? getDefaultRange(referenceDate, timeZone) : undefined,
    [referenceDate, timeZone],
  );

  const resetFilters = useCallback(() => {
    setSearch("");
    setDebouncedSearch("");
    setRange(defaultRange);
    setStatusFilterState(DEFAULT_STATUS);
    setCustomerId(lockedCustomerId);
  }, [defaultRange, lockedCustomerId]);

  const activeFilterCount = useMemo(() => {
    let count = 0;

    if (!lockCustomer && customerId) count += 1;

    if (!isSameRange(range, defaultRange)) count += 1;

    if (!isDefaultStatus(statusFilter)) count += 1;

    return count;
  }, [lockCustomer, customerId, range, defaultRange, statusFilter]);

  useEffect(() => {
    const timer = setTimeout(() => setDebouncedSearch(search.trim()), 300);
    return () => clearTimeout(timer);
  }, [search]);

  const load = useCallback(async () => {
    const current = ++requestId.current;
    setLoading(true);
    try {
      const request = {
        search: debouncedSearch || undefined,
        page: page + 1,
        limit: PAGE_SIZE,
        status: statusFilter,
        start: range?.start,
        end: range?.end,
        customer: customerId ? [customerId] : undefined,
        sort,
      };

      const result = referenceDate
        ? await appointmentsApi.getAppointments({
            ...request,
            referenceDate,
          })
        : await appointmentsApi.getAppointments(request);

      if (current === requestId.current) {
        setItems(result.items);
        setTotal(result.total);
      }
    } catch {
      if (current === requestId.current) {
        setItems([]);
        setTotal(0);
      }
    } finally {
      if (current === requestId.current) {
        setLoading(false);
      }
    }
  }, [
    debouncedSearch,
    range,
    statusFilter,
    customerId,
    sort,
    page,
    referenceDate,
  ]);

  useEffect(() => {
    if (!open) {
      return;
    }

    load();
  }, [open, load]);

  // Reset to the first page whenever the filters or sort change.
  useEffect(() => {
    setPage(0);
  }, [debouncedSearch, range, statusFilter, customerId, sort]);

  useEffect(() => {
    if (!open) {
      setSearch("");
      setDebouncedSearch("");
      setRange(undefined);
      setStatusFilterState(DEFAULT_STATUS);
      setCustomerId(undefined);
      setSort(DEFAULT_SORT);
      setPage(0);
      setSelected(undefined);
      return;
    }

    setRange(defaultRange);
    setStatusFilterState(DEFAULT_STATUS);
    setCustomerId(lockedCustomerId);
    setSort(referenceDate ? REFERENCE_DATE_SORT : DEFAULT_SORT);
    setPage(0);
    setSelected(undefined);
  }, [open, defaultRange, referenceDate, lockedCustomerId]);

  const toggleSort = (id: string) => {
    setSort((current) => {
      const active = current[0]?.id === id;
      return [{ id, desc: active ? !current[0]?.desc : false }];
    });
  };

  const formatTime = (value: Date | string) =>
    DateTime.fromJSDate(new Date(value), { zone: timeZone }).toLocaleString(
      DateTime.DATETIME_MED,
      { locale },
    );

  const renderSortHead = (field: string, labelKey: string, align?: "right") => {
    const active = sort[0]?.id === field;
    const Icon = active
      ? sort[0]?.desc
        ? ArrowDown
        : ArrowUp
      : ChevronsUpDown;

    return (
      <button
        type="button"
        onClick={() => toggleSort(field)}
        className={cn(
          "inline-flex items-center gap-1 hover:text-foreground",
          align === "right" && "flex-row-reverse",
          active ? "text-foreground" : "text-muted-foreground",
        )}
      >
        {t(labelKey as AdminKeys)}
        <Icon className="size-3.5" />
      </button>
    );
  };

  const from = total === 0 ? 0 : page * PAGE_SIZE + 1;
  const to = Math.min(total, page * PAGE_SIZE + items.length);
  const hasNextPage = (page + 1) * PAGE_SIZE < total;
  const columnCount = referenceDate ? 7 : 6;

  const confirm = async () => {
    if (!selected) {
      return;
    }

    const appointment = items.find((item) => item._id === selected);
    if (!appointment) {
      return;
    }

    setSubmitting(true);
    try {
      await onConfirm(selected, appointment);
      onOpenChange(false);
    } finally {
      setSubmitting(false);
    }
  };

  const additionalFilters = (
    <>
      {!lockCustomer && (
        <CustomerSelector
          value={customerId}
          allowClear
          onItemSelect={(value) => setCustomerId(value)}
          className="w-full md:w-56"
        />
      )}
      <CalendarDateRangePicker
        range={range}
        onChange={setRange}
        timeZone={timeZone}
        size="sm"
        className="w-full md:w-auto"
      />
      <DataTableFilterBox
        filterKey="status"
        title={t("appointments.table.filters.status")}
        options={appointmentStatuses.map((value) => ({
          value,
          label: t(`appointments.status.${value}`),
        }))}
        setFilterValue={setStatusFilter}
        filterValue={statusFilter}
      />
    </>
  );

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[80%]">
        <DialogHeader>
          <DialogTitle>{t("syncedPayments.assignDialog.title")}</DialogTitle>
          <DialogDescription>
            {t("syncedPayments.assignDialog.description")}
          </DialogDescription>
        </DialogHeader>

        <div className="flex min-w-0 w-full flex-nowrap items-center gap-2">
          <div className="min-w-36 flex-1">
            <Input
              h="sm"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder={t("syncedPayments.assignDialog.searchPlaceholder")}
              className="w-full min-w-0"
            />
          </div>
          <ResponsiveFilterBar
            drawerTitle={t("common.labels.filters")}
            onReset={resetFilters}
            activeCount={activeFilterCount}
          >
            {additionalFilters}
          </ResponsiveFilterBar>
        </div>

        <ScrollArea className="max-h-[calc(100vh-350px)] rounded-md border border-border">
          <RadioGroup
            value={selected}
            onValueChange={setSelected}
            className="gap-0"
          >
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="w-10" />
                  <TableHead>
                    {renderSortHead(
                      "service.name",
                      "syncedPayments.assignDialog.columns.option",
                    )}
                  </TableHead>
                  <TableHead>
                    {renderSortHead(
                      "customer.name",
                      "syncedPayments.assignDialog.columns.customer",
                    )}
                  </TableHead>
                  <TableHead className={DATE_COLUMN_CLASS}>
                    {renderSortHead(
                      "dateTime",
                      "syncedPayments.assignDialog.columns.dateTime",
                    )}
                  </TableHead>
                  {referenceDate && (
                    <TableHead className={RELATIVE_COLUMN_CLASS}>
                      {renderSortHead(
                        "referenceDateDistanceMs",
                        "syncedPayments.assignDialog.columns.paymentOffset",
                      )}
                    </TableHead>
                  )}
                  <TableHead className={DATE_COLUMN_CLASS}>
                    {renderSortHead(
                      "createdAt",
                      "syncedPayments.assignDialog.columns.requestedAt",
                    )}
                  </TableHead>
                  <TableHead className="text-right">
                    {renderSortHead(
                      "totalPrice",
                      "syncedPayments.assignDialog.columns.price",
                    )}
                  </TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {loading ? (
                  <TableRow>
                    <TableCell colSpan={columnCount}>
                      <div className="flex justify-center py-8">
                        <Spinner />
                      </div>
                    </TableCell>
                  </TableRow>
                ) : items.length === 0 ? (
                  <TableRow>
                    <TableCell
                      colSpan={columnCount}
                      className="py-8 text-center text-base text-muted-foreground"
                    >
                      {t("syncedPayments.assignDialog.empty")}
                    </TableCell>
                  </TableRow>
                ) : (
                  items.map((appointment) => {
                    const isCurrent = appointment._id === currentAppointmentId;
                    return (
                      <TableRow
                        key={appointment._id}
                        data-state={
                          selected === appointment._id ? "selected" : undefined
                        }
                        className={isCurrent ? "opacity-50" : "cursor-pointer"}
                        onClick={() =>
                          !isCurrent && setSelected(appointment._id)
                        }
                      >
                        <TableCell>
                          <RadioGroupItem
                            value={appointment._id}
                            disabled={isCurrent}
                            aria-label={appointment.service.name}
                          />
                        </TableCell>
                        <TableCell>{appointment.service.name}</TableCell>
                        <TableCell>
                          {appointment.customer?.name ? (
                            <CustomerName customer={appointment.customer} />
                          ) : (
                            "-"
                          )}
                        </TableCell>
                        <TableCell className={DATE_COLUMN_CLASS}>
                          {formatTime(appointment.dateTime)}
                        </TableCell>
                        {referenceDate && (
                          <TableCell className={RELATIVE_COLUMN_CLASS}>
                            {formatPaymentOffset(
                              appointment.endAt,
                              referenceDate,
                              timeZone,
                              t,
                            )}
                          </TableCell>
                        )}
                        <TableCell className={DATE_COLUMN_CLASS}>
                          {formatTime(appointment.createdAt)}
                        </TableCell>
                        <TableCell className="text-right">
                          {appointment.totalPrice
                            ? currencyFormat(appointment.totalPrice)
                            : "-"}
                        </TableCell>
                      </TableRow>
                    );
                  })
                )}
              </TableBody>
            </Table>
          </RadioGroup>
        </ScrollArea>

        <div className="flex items-center justify-between gap-3">
          <span className="text-sm text-muted-foreground">
            {t("syncedPayments.pagination.summary", { from, to, total })}
          </span>
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              disabled={page === 0 || loading}
              onClick={() => setPage((current) => Math.max(0, current - 1))}
            >
              {t("syncedPayments.pagination.previous")}
            </Button>
            <Button
              variant="outline"
              size="sm"
              disabled={!hasNextPage || loading}
              onClick={() => setPage((current) => current + 1)}
            >
              {t("syncedPayments.pagination.next")}
            </Button>
          </div>
        </div>

        <DialogFooter>
          <Button
            variant="outline"
            onClick={() => onOpenChange(false)}
            disabled={submitting}
          >
            {t("syncedPayments.assignDialog.cancel")}
          </Button>
          <Button onClick={confirm} disabled={!selected || submitting}>
            {submitting && <Spinner />}{" "}
            {t("syncedPayments.assignDialog.confirm")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};
