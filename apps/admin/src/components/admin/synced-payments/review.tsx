"use client";

import { syncedPaymentsApi } from "@hacado/api-sdk/admin/synced-payments";
import { useI18n } from "@hacado/i18n/client";
import {
  HydratedSyncedPayment,
  syncedPaymentStatus,
  SyncedPaymentStatus,
} from "@hacado/types/booking";
import { ResponsiveFilterBar } from "@hacado/ui-admin-kit/data-table";
import {
  AssignAppointmentDialog,
  EditSyncedPaymentAmountsDialog,
  RecordSyncedPaymentDialog,
  SyncedPaymentCard,
  SyncedPaymentCardSkeleton,
} from "@hacado/ui-admin-kit/payments";
import { useAuth } from "@hacado/ui-admin/context";
import {
  DataTableFilterBox,
  DataTableRangeBox,
  DataTableResetFilter,
  DataTableToolbar,
  TableToolbarActionLabel,
} from "@hacado/ui-admin/data-table";
import { EmptyState } from "@hacado/ui-admin/empty-state";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@hacado/ui/alert-dialog";
import { Button } from "@hacado/ui/button";
import { Link } from "@hacado/ui/link";
import {
  RadioButtonGroup,
  RadioButtonGroupItem,
} from "@hacado/ui/radio-button-group";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@hacado/ui/select";
import { toastPromise } from "@hacado/ui/sonner";
import { Spinner } from "@hacado/ui/spinner";
import { canManageSyncedPayments } from "@hacado/utils/permissions";
import { Check } from "lucide-react";
import { useSearchParams } from "next/navigation";
import { useQueryState } from "nuqs";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  getSyncedPaymentSortPresetId,
  syncedPaymentsInboxSearchParams,
  syncedPaymentSortOptions,
  syncedPaymentSortPresets,
} from "./search-params";

const NEEDS_REVIEW: SyncedPaymentStatus[] = ["matched", "unmatched"];
const PAGE_SIZE = 20;

export const SyncedPaymentsReview = () => {
  const t = useI18n("admin");
  const { user } = useAuth();
  const canManage = canManageSyncedPayments(user);

  const searchParams = useSearchParams();
  const externalId = searchParams.get("externalId") || undefined;

  const [showAll, setShowAll] = useQueryState(
    "showAll",
    syncedPaymentsInboxSearchParams.showAll.withOptions({ shallow: false }),
  );

  const [statusFilter, setStatusFilter] = useQueryState(
    "status",
    syncedPaymentsInboxSearchParams.status.withOptions({ shallow: false }),
  );

  const [start, setStart] = useQueryState(
    "start",
    syncedPaymentsInboxSearchParams.start.withOptions({ shallow: false }),
  );

  const [end, setEnd] = useQueryState(
    "end",
    syncedPaymentsInboxSearchParams.end.withOptions({ shallow: false }),
  );

  const [sort, setSort] = useQueryState(
    "sort",
    syncedPaymentsInboxSearchParams.sort.withOptions({ shallow: false }),
  );

  const [page, setPage] = useQueryState(
    "page",
    syncedPaymentsInboxSearchParams.page.withOptions({ shallow: false }),
  );

  const [items, setItems] = useState<HydratedSyncedPayment[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [pendingId, setPendingId] = useState<string | null>(null);
  const [assignTarget, setAssignTarget] =
    useState<HydratedSyncedPayment | null>(null);

  const [editTarget, setEditTarget] = useState<HydratedSyncedPayment | null>(
    null,
  );

  const [recordTarget, setRecordTarget] =
    useState<HydratedSyncedPayment | null>(null);

  const [approvingAll, setApprovingAll] = useState(false);
  const [approveAllOpen, setApproveAllOpen] = useState(false);
  const loadRequest = useRef(0);

  const effectiveStatus = useMemo(() => {
    if (!showAll) return NEEDS_REVIEW;

    return statusFilter?.length ? statusFilter : undefined;
  }, [showAll, statusFilter]);

  const sortPresetId = getSyncedPaymentSortPresetId(sort);
  const currentPage = page ?? 1;

  const isAnyFilterActive = useMemo(
    () => !!start || !!end || (!!showAll && !!statusFilter?.length),
    [start, end, showAll, statusFilter],
  );

  const activeFilterCount = useMemo(() => {
    let count = 0;
    if (start || end) count += 1;
    if (showAll && statusFilter?.length) count += 1;
    return count;
  }, [start, end, showAll, statusFilter]);

  const load = useCallback(async () => {
    const requestId = ++loadRequest.current;
    setLoading(true);
    try {
      const result = await syncedPaymentsApi.listSyncedPayments({
        status: effectiveStatus,
        limit: PAGE_SIZE,
        offset: (currentPage - 1) * PAGE_SIZE,
        start: start ?? undefined,
        end: end ?? undefined,
        externalId,
        sort: sort ?? undefined,
      });

      if (requestId !== loadRequest.current) {
        return;
      }

      setItems(result.items);
      setTotal(result.total);
    } catch {
      if (requestId !== loadRequest.current) {
        return;
      }

      setItems([]);
      setTotal(0);
    } finally {
      if (requestId === loadRequest.current) {
        setLoading(false);
      }
    }
  }, [effectiveStatus, currentPage, start, end, externalId, sort]);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    if (externalId && !showAll) {
      setShowAll(true);
    }
  }, [externalId, showAll, setShowAll]);

  const approveAll = useCallback(async () => {
    setApprovingAll(true);
    try {
      const result = await toastPromise(
        syncedPaymentsApi.confirmAllMatchedSyncedPayments({
          start: start ?? undefined,
          end: end ?? undefined,
          externalId,
        }),
        {
          success: (data) =>
            t("syncedPayments.toast.approveAllSuccess", {
              count: data.count,
            }),
          error: t("syncedPayments.toast.approveAllError"),
        },
      );

      if (result.count > 0) {
        await load();
      }

      setApproveAllOpen(false);
    } catch {
      // toastPromise already surfaced the error
    } finally {
      setApprovingAll(false);
    }
  }, [end, externalId, load, start, t]);

  const runAction = useCallback(
    async (id: string, action: () => Promise<unknown>) => {
      setPendingId(id);
      try {
        await toastPromise(action(), {
          success: t("syncedPayments.toast.success"),
          error: t("syncedPayments.toast.error"),
        });

        await load();
      } catch {
        // toastPromise already surfaced the error
      } finally {
        setPendingId(null);
      }
    },
    [load, t],
  );

  const resetFilters = useCallback(() => {
    void setStart(null);
    void setEnd(null);
    void setStatusFilter(null);
    void setPage(1);
  }, [setStart, setEnd, setStatusFilter, setPage]);

  const setStartValue = useCallback(
    async (value: Date | ((old: Date | null) => Date | null) | null) => {
      const params = await setStart(value);
      await setPage(1);
      return params;
    },
    [setStart, setPage],
  );

  const setEndValue = useCallback(
    async (value: Date | ((old: Date | null) => Date | null) | null) => {
      const params = await setEnd(value);
      await setPage(1);
      return params;
    },
    [setEnd, setPage],
  );

  const handleShowAllChange = (value: string) => {
    const nextShowAll = value === "all";
    void setShowAll(nextShowAll);
    if (!nextShowAll) {
      void setStatusFilter(null);
    }

    void setPage(1);
  };

  const handleSortChange = (value: string) => {
    const preset = syncedPaymentSortPresets.find((item) => item.id === value);
    if (!preset) return;

    void setSort([...preset.sort]);
    void setPage(1);
  };

  const from = total === 0 ? 0 : (currentPage - 1) * PAGE_SIZE + 1;
  const to = Math.min(total, (currentPage - 1) * PAGE_SIZE + items.length);
  const hasNextPage = currentPage * PAGE_SIZE < total;
  const busy = loading || approvingAll || pendingId !== null;

  return (
    <div className="flex flex-col gap-4">
      {externalId ? (
        <div className="flex items-center justify-between gap-2 rounded-md border border-border bg-muted/40 px-4 py-2 text-base">
          <span className="text-muted-foreground">
            {t("syncedPayments.filters.singleTransaction")}
          </span>
          <Link href="/dashboard/financials/inbox" variant="underline">
            {t("syncedPayments.filters.viewAll")}
          </Link>
        </div>
      ) : null}

      <DataTableToolbar
        actions={
          canManage && !showAll ? (
            <Button
              size="sm"
              disabled={busy}
              onClick={() => setApproveAllOpen(true)}
            >
              <Check />
              <TableToolbarActionLabel>
                {t("syncedPayments.actions.approveAll")}
              </TableToolbarActionLabel>
            </Button>
          ) : undefined
        }
      >
        <RadioButtonGroup
          value={showAll ? "all" : "needsReview"}
          onValueChange={handleShowAllChange}
          joined
          className="shrink-0"
        >
          <RadioButtonGroupItem value="needsReview" size="sm">
            {t("syncedPayments.filters.needsReview")}
          </RadioButtonGroupItem>
          <RadioButtonGroupItem value="all" size="sm">
            {t("syncedPayments.filters.all")}
          </RadioButtonGroupItem>
        </RadioButtonGroup>
        <ResponsiveFilterBar
          drawerTitle={t("syncedPayments.filters.drawerTitle")}
          onReset={resetFilters}
          activeCount={activeFilterCount}
          sortOptions={syncedPaymentSortOptions}
          sortSchemaDefault={syncedPaymentsInboxSearchParams.sort.defaultValue}
        >
          {showAll ? (
            <DataTableFilterBox
              filterKey="status"
              title={t("syncedPayments.filters.status")}
              options={syncedPaymentStatus.map((status) => ({
                value: status,
                label: t(`syncedPayments.status.${status}`),
              }))}
              setFilterValue={async (value) => {
                const params = await setStatusFilter(value);
                await setPage(1);
                return params;
              }}
              filterValue={statusFilter ?? []}
            />
          ) : null}
          <DataTableRangeBox
            startValue={start}
            endValue={end}
            setStartValue={setStartValue}
            setEndValue={setEndValue}
          />
        </ResponsiveFilterBar>
        <Select value={sortPresetId} onValueChange={handleSortChange}>
          <SelectTrigger
            size="sm"
            className="hidden w-[11.5rem] shrink-0 px-2.5 text-sm md:flex"
          >
            <SelectValue placeholder={t("syncedPayments.filters.sort.label")} />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="transactionTime-desc">
              {t("syncedPayments.filters.sort.transactionTimeDesc")}
            </SelectItem>
            <SelectItem value="transactionTime-asc">
              {t("syncedPayments.filters.sort.transactionTimeAsc")}
            </SelectItem>
            <SelectItem value="amount-desc">
              {t("syncedPayments.filters.sort.amountDesc")}
            </SelectItem>
            <SelectItem value="amount-asc">
              {t("syncedPayments.filters.sort.amountAsc")}
            </SelectItem>
          </SelectContent>
        </Select>
        <DataTableResetFilter
          isFilterActive={isAnyFilterActive}
          onReset={resetFilters}
        />
      </DataTableToolbar>

      {!loading && items.length === 0 ? (
        <EmptyState title={t("syncedPayments.empty")} />
      ) : (
        <div className="flex flex-col gap-3 xl:grid xl:grid-cols-2 xl:gap-3">
          {loading
            ? Array.from({ length: 6 }).map((_, index) => (
                <SyncedPaymentCardSkeleton key={`skeleton-${index}`} />
              ))
            : items.map((item) => (
                <SyncedPaymentCard
                  key={item._id}
                  payment={item}
                  disabled={pendingId === item._id || approvingAll}
                  onConfirm={
                    canManage
                      ? () =>
                          runAction(item._id, () =>
                            syncedPaymentsApi.confirmSyncedPayment(item._id),
                          )
                      : undefined
                  }
                  onReject={
                    canManage
                      ? () =>
                          runAction(item._id, () =>
                            syncedPaymentsApi.rejectSyncedPayment(item._id),
                          )
                      : undefined
                  }
                  onIgnore={
                    canManage
                      ? () =>
                          runAction(item._id, () =>
                            syncedPaymentsApi.ignoreSyncedPayment(item._id),
                          )
                      : undefined
                  }
                  onAssignSuggestion={
                    canManage
                      ? (appointmentId) =>
                          runAction(item._id, () =>
                            item.appointmentId
                              ? syncedPaymentsApi.reassignSyncedPayment(
                                  item._id,
                                  appointmentId,
                                )
                              : syncedPaymentsApi.assignSyncedPayment(
                                  item._id,
                                  appointmentId,
                                ),
                          )
                      : undefined
                  }
                  onAssignOther={
                    canManage ? () => setAssignTarget(item) : undefined
                  }
                  onEditAmounts={
                    canManage ? () => setEditTarget(item) : undefined
                  }
                  onRecord={canManage ? () => setRecordTarget(item) : undefined}
                  onUnassign={
                    canManage
                      ? () =>
                          runAction(item._id, () =>
                            syncedPaymentsApi.unassignSyncedPayment(item._id),
                          )
                      : undefined
                  }
                  onUnrecord={
                    canManage
                      ? () =>
                          runAction(item._id, () =>
                            syncedPaymentsApi.unrecordSyncedPayment(item._id),
                          )
                      : undefined
                  }
                />
              ))}
        </div>
      )}

      {!loading && total > 0 ? (
        <div className="flex items-center justify-between gap-3 pt-2">
          <span className="text-sm text-muted-foreground">
            {t("syncedPayments.pagination.summary", { from, to, total })}
          </span>
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              disabled={currentPage <= 1}
              onClick={() => setPage(Math.max(1, currentPage - 1))}
            >
              {t("syncedPayments.pagination.previous")}
            </Button>
            <Button
              variant="outline"
              size="sm"
              disabled={!hasNextPage}
              onClick={() => setPage(currentPage + 1)}
            >
              {t("syncedPayments.pagination.next")}
            </Button>
          </div>
        </div>
      ) : null}

      <AssignAppointmentDialog
        open={assignTarget !== null}
        onOpenChange={(open) => !open && setAssignTarget(null)}
        referenceDate={assignTarget?.transactionTime}
        currentAppointmentId={assignTarget?.appointmentId}
        onConfirm={async (appointmentId) => {
          if (!assignTarget) {
            return;
          }

          const target = assignTarget;
          setAssignTarget(null);
          await runAction(target._id, () =>
            target.appointmentId
              ? syncedPaymentsApi.reassignSyncedPayment(
                  target._id,
                  appointmentId,
                )
              : syncedPaymentsApi.assignSyncedPayment(
                  target._id,
                  appointmentId,
                ),
          );
        }}
      />

      {editTarget ? (
        <EditSyncedPaymentAmountsDialog
          open={editTarget !== null}
          onOpenChange={(open) => !open && setEditTarget(null)}
          payment={editTarget}
          onUpdated={() => load()}
        />
      ) : null}

      <RecordSyncedPaymentDialog
        open={recordTarget !== null}
        onOpenChange={(open) => !open && setRecordTarget(null)}
        onConfirm={async (details) => {
          if (!recordTarget) {
            return;
          }

          const target = recordTarget;
          setRecordTarget(null);
          await runAction(target._id, () =>
            syncedPaymentsApi.recordSyncedPayment(target._id, details),
          );
        }}
      />

      <AlertDialog
        open={approveAllOpen}
        onOpenChange={(open) => {
          if (!open && approvingAll) {
            return;
          }

          setApproveAllOpen(open);
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              {t("syncedPayments.approveAllDialog.title")}
            </AlertDialogTitle>
            <AlertDialogDescription>
              {t("syncedPayments.approveAllDialog.description")}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={approvingAll}>
              {t("syncedPayments.approveAllDialog.cancel")}
            </AlertDialogCancel>
            <AlertDialogAction asChild>
              <Button onClick={approveAll} disabled={approvingAll}>
                {approvingAll ? <Spinner /> : null}
                {t("syncedPayments.approveAllDialog.confirm")}
              </Button>
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
};
