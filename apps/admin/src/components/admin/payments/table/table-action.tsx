"use client";

import { paymentsSearchParams } from "@hacado/api-sdk/admin/search-params/payments";
import { useI18n } from "@hacado/i18n/client";
import {
  paymentMethods,
  paymentStatus,
  paymentType,
} from "@hacado/types/booking";
import { ResponsiveFilterBar } from "@hacado/ui-admin-kit/data-table";
import {
  AppointmentsDataTableAsyncFilterBox,
  CustomersDataTableAsyncFilterBox,
  DataTableFilterBox,
  DataTableRangeBox,
  DataTableResetFilter,
  DataTableSearch,
  DataTableToolbar,
} from "@hacado/ui-admin/data-table";
import React, { useMemo } from "react";
import { AddPaymentButton } from "../add-payment-button";
import { paymentSortOptions } from "./columns";
import { ExportPaymentsButton } from "./export-payments-button";
import { usePaymentsTableFilters } from "./use-table-filters";

export const PaymentsTableAction: React.FC<{
  className?: string;
  showCustomerFilter?: boolean;
  customerIdLock?: string;
  showAddPayment?: boolean;
  actions?: React.ReactNode;
}> = ({
  className,
  showCustomerFilter = true,
  customerIdLock,
  showAddPayment = false,
  actions,
}) => {
  const {
    isAnyFilterActive,
    resetFilters,
    searchQuery,
    setSearchQuery,
    setPage,
    typeFilter,
    setTypeFilter,
    methodFilter,
    setMethodFilter,
    statusFilter,
    setStatusFilter,
    start,
    end,
    setStartValue,
    setEndValue,
    customerFilter,
    setCustomerFilter,
    appointmentFilter,
    setAppointmentFilter,
  } = usePaymentsTableFilters();

  const t = useI18n("admin");

  const activeFilterCount = useMemo(() => {
    let count = 0;
    if (typeFilter?.length) count += 1;
    if (methodFilter?.length) count += 1;
    if (statusFilter?.length) count += 1;
    if (customerFilter?.length) count += 1;
    if (appointmentFilter?.length) count += 1;
    if (start || end) count += 1;
    return count;
  }, [
    typeFilter,
    methodFilter,
    statusFilter,
    customerFilter,
    appointmentFilter,
    start,
    end,
  ]);

  const additionalFilters = (
    <>
      <DataTableFilterBox
        filterKey="type"
        title={t("paymentsList.columns.type")}
        options={paymentType.map((type) => ({
          value: type,
          label: t(`payment.types.${type}`),
        }))}
        setFilterValue={setTypeFilter as any}
        filterValue={typeFilter ?? []}
      />
      <DataTableFilterBox
        filterKey="method"
        title={t("paymentsList.columns.method")}
        options={paymentMethods.map((method) => ({
          value: method,
          label: t(`common.labels.paymentMethod.${method}`),
        }))}
        setFilterValue={setMethodFilter as any}
        filterValue={methodFilter ?? []}
      />
      <DataTableFilterBox
        filterKey="status"
        title={t("paymentsList.columns.status")}
        options={paymentStatus.map((status) => ({
          value: status,
          label: t(`common.labels.paymentStatus.${status}`),
        }))}
        setFilterValue={setStatusFilter as any}
        filterValue={statusFilter ?? []}
      />
      {showCustomerFilter && (
        <CustomersDataTableAsyncFilterBox
          filterValue={customerFilter}
          setFilterValue={setCustomerFilter}
          maxAmount={1}
        />
      )}
      <AppointmentsDataTableAsyncFilterBox
        filterValue={appointmentFilter}
        setFilterValue={setAppointmentFilter}
        customerId={customerIdLock}
      />
      <DataTableRangeBox
        startValue={start}
        endValue={end}
        setStartValue={setStartValue}
        setEndValue={setEndValue}
      />
    </>
  );

  const toolbarActions = (
    <>
      <ExportPaymentsButton customerIdLock={customerIdLock} />
      {showAddPayment ? <AddPaymentButton customerId={customerIdLock} /> : null}
      {actions}
    </>
  );

  return (
    <DataTableToolbar actions={toolbarActions} className={className}>
      <DataTableSearch
        searchKey="search"
        searchQuery={searchQuery}
        setSearchQuery={setSearchQuery}
        setPage={setPage}
        placeholder={t("paymentsList.table.filters.searchPlaceholder")}
      />
      <ResponsiveFilterBar
        drawerTitle={t("paymentsList.table.filters.drawerTitle")}
        onReset={resetFilters}
        activeCount={activeFilterCount}
        sortOptions={paymentSortOptions}
        sortSchemaDefault={paymentsSearchParams.sort.defaultValue}
      >
        {additionalFilters}
      </ResponsiveFilterBar>
      <DataTableResetFilter
        isFilterActive={isAnyFilterActive}
        onReset={resetFilters}
      />
    </DataTableToolbar>
  );
};
