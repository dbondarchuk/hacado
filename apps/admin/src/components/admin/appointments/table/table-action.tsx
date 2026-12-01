"use client";

import { useCanUseFeature } from "@/lib/billing/use-subscription-plan-access";
import { appointmentsSearchParams } from "@hacado/api-sdk/admin/search-params/appointments";
import { useI18n } from "@hacado/i18n/client";
import { appointmentStatuses } from "@hacado/types/booking";
import { ResponsiveFilterBar } from "@hacado/ui-admin-kit/data-table";
import { useAuth } from "@hacado/ui-admin/context";
import {
  CustomersDataTableAsyncFilterBox,
  DataTableFilterBox,
  DataTableRangeBox,
  DataTableResetFilter,
  DataTableSearch,
  DataTableToolbar,
  DiscountsDataTableAsyncFilterBox,
  MembersDataTableAsyncFilterBox,
  OptionsDataTableAsyncFilterBox,
  PackagesDataTableAsyncFilterBox,
} from "@hacado/ui-admin/data-table";
import { Button } from "@hacado/ui/button";
import { cn } from "@hacado/ui/cn";
import { canFilterByMember } from "@hacado/utils/permissions";
import { X } from "lucide-react";
import React, { useMemo } from "react";
import { appointmentSortOptions } from "./columns";
import { useAppointmentsTableFilters } from "./use-table-filters";

export const AppointmentsTableAction: React.FC<{
  showCustomerFilter?: boolean;
  className?: string;
  soldPackageFilterName?: string | null;
  actions?: React.ReactNode;
}> = ({ showCustomerFilter, className, soldPackageFilterName, actions }) => {
  const t = useI18n("admin");
  const { user } = useAuth();
  const showMemberFilter = canFilterByMember(user);
  const {
    statusFilter,
    setStatusFilter,
    isAnyFilterActive,
    resetFilters,
    searchQuery,
    setPage,
    setSearchQuery,
    start,
    end,
    setStartValue,
    setEndValue,
    optionFilter,
    setOptionFilter,
    customerFilter,
    setCustomerFilter,
    discountFilter,
    setDiscountFilter,
    memberFilter,
    setMemberFilter,
    packageFilter,
    setPackageFilter,
    customerPackageId,
    setCustomerPackageId,
  } = useAppointmentsTableFilters();

  const canUseDiscounts = useCanUseFeature("discounts");
  const canUsePackages = useCanUseFeature("packages");

  const activeFilterCount = useMemo(() => {
    let count = 0;
    if (optionFilter?.length) count += 1;
    if (statusFilter !== appointmentsSearchParams.status.defaultValue) {
      count += 1;
    }

    if (start || end) count += 1;
    if (customerFilter?.length) count += 1;
    if (discountFilter?.length) count += 1;
    if (packageFilter?.length) count += 1;
    if (memberFilter?.length) count += 1;
    if (customerPackageId) count += 1;
    return count;
  }, [
    optionFilter,
    statusFilter,
    start,
    end,
    customerFilter,
    discountFilter,
    packageFilter,
    memberFilter,
    customerPackageId,
  ]);

  const additionalFilters = (
    <>
      <OptionsDataTableAsyncFilterBox
        filterKey="option"
        filterValue={optionFilter}
        setFilterValue={setOptionFilter}
      />
      <DataTableFilterBox
        filterKey="status"
        title={t("appointments.table.filters.status")}
        options={appointmentStatuses.map((value) => ({
          value,
          label: t(`appointments.status.${value}`),
        }))}
        setFilterValue={setStatusFilter as any}
        filterValue={statusFilter}
      />
      <DataTableRangeBox
        title={t("appointments.table.filters.dateRange")}
        startValue={start}
        endValue={end}
        setStartValue={setStartValue}
        setEndValue={setEndValue}
      />
      {showCustomerFilter && (
        <CustomersDataTableAsyncFilterBox
          filterValue={customerFilter}
          setFilterValue={setCustomerFilter}
        />
      )}
      {canUseDiscounts && (
        <DiscountsDataTableAsyncFilterBox
          filterValue={discountFilter}
          setFilterValue={setDiscountFilter}
        />
      )}
      {canUsePackages && (
        <PackagesDataTableAsyncFilterBox
          filterKey="package"
          title={t("appointments.table.filters.package")}
          filterValue={packageFilter}
          setFilterValue={setPackageFilter}
        />
      )}
      {showMemberFilter ? (
        <MembersDataTableAsyncFilterBox
          filterValue={memberFilter || []}
          setFilterValue={setMemberFilter as any}
        />
      ) : null}
    </>
  );

  return (
    <div className={cn("flex min-w-0 flex-col gap-3", className)}>
      {customerPackageId ? (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-md border bg-muted/40 px-3 py-2 text-sm">
          <span>
            {t("appointments.table.filters.soldPackageActive", {
              name:
                soldPackageFilterName ??
                t("appointments.table.filters.soldPackageFallback"),
            })}
          </span>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            className="h-7 px-2"
            onClick={() => {
              void setCustomerPackageId(null);
              void setPage(1);
            }}
          >
            <X className="size-3.5" />
            {t("appointments.table.filters.clearSoldPackage")}
          </Button>
        </div>
      ) : null}
      <DataTableToolbar actions={actions}>
        <DataTableSearch
          searchKey="name"
          searchQuery={searchQuery}
          setSearchQuery={setSearchQuery}
          setPage={setPage}
        />
        <ResponsiveFilterBar
          drawerTitle={t("appointments.table.filters.drawerTitle")}
          onReset={resetFilters}
          activeCount={activeFilterCount}
          sortOptions={appointmentSortOptions}
          sortSchemaDefault={appointmentsSearchParams.sort.defaultValue}
        >
          {additionalFilters}
        </ResponsiveFilterBar>
        <DataTableResetFilter
          isFilterActive={isAnyFilterActive}
          onReset={resetFilters}
        />
      </DataTableToolbar>
    </div>
  );
};
