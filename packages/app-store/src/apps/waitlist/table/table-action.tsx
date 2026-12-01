"use client";

import { useI18n } from "@hacado/i18n/client";

import { ResponsiveFilterBar } from "@hacado/ui-admin-kit/data-table";
import { useAuth } from "@hacado/ui-admin/context";
import {
  CustomersDataTableAsyncFilterBox,
  DataTableFilterBox,
  DataTableRangeBox,
  DataTableResetFilter,
  DataTableSearch,
  DataTableToolbar,
  MembersDataTableAsyncFilterBox,
  OptionsDataTableAsyncFilterBox,
  useSelectedRowsStore,
} from "@hacado/ui-admin/data-table";
import { SelectionActionBar } from "@hacado/ui-admin/selection-action-bar";
import { canFilterByMember, hasPermission } from "@hacado/utils/permissions";

import React, { useMemo } from "react";
import { WaitlistStatus, waitlistStatus } from "../models";
import {
  WaitlistAdminKeys,
  WaitlistAdminNamespace,
  waitlistAdminNamespace,
} from "../translations/types";
import { waitlistSortOptions } from "./columns";
import { DismissSelectedWaitlistEntriesButton } from "./dismiss-selected";
import { NewEntryDialog } from "./new-entry";
import { searchParams } from "./search-params";
import { SettingsDialog } from "./settings";
import { useWaitlistTableFilters } from "./use-table-filters";

export const WaitlistTableAction: React.FC<{
  appId: string;
  /** When set, customer filter is hidden and table is fixed to this customer (e.g. on customer tab). */
  customerIdLock?: string;
}> = ({ appId, customerIdLock }) => {
  const {
    statusFilter,
    setStatusFilter,
    customerFilter,
    setCustomerFilter,
    optionFilter,
    setOptionFilter,
    memberFilter,
    setMemberFilter,
    isAnyFilterActive,
    resetFilters,
    searchQuery,
    setPage,
    setSearchQuery,
    start,
    setStartValue,
    end,
    setEndValue,
  } = useWaitlistTableFilters();

  const { rowSelection } = useSelectedRowsStore();
  const { user } = useAuth();
  const t = useI18n<WaitlistAdminNamespace, WaitlistAdminKeys>(
    waitlistAdminNamespace,
  );

  const showMemberFilter = canFilterByMember(user);
  const canUpdateSettings = hasPermission(user, "settings", "update");

  const activeFilterCount = useMemo(() => {
    let count = 0;
    if (statusFilter !== searchParams.status.defaultValue) count += 1;
    if (customerFilter?.length) count += 1;
    if (optionFilter?.length) count += 1;
    if (memberFilter?.length) count += 1;
    if (start || end) count += 1;
    return count;
  }, [statusFilter, customerFilter, optionFilter, memberFilter, start, end]);

  const additionalFilters = (
    <>
      <DataTableFilterBox
        filterKey="status"
        title={t("table.columns.status")}
        options={[...waitlistStatus, "expired"].map((status) => ({
          value: status,
          label: t(`statuses.${status as WaitlistStatus | "expired"}`),
        }))}
        setFilterValue={setStatusFilter as any}
        filterValue={statusFilter}
      />
      {!customerIdLock && (
        <CustomersDataTableAsyncFilterBox
          filterValue={customerFilter}
          setFilterValue={setCustomerFilter}
        />
      )}
      <OptionsDataTableAsyncFilterBox
        filterValue={optionFilter}
        setFilterValue={setOptionFilter}
      />
      {showMemberFilter ? (
        <MembersDataTableAsyncFilterBox
          title={t("table.columns.member")}
          filterValue={memberFilter || []}
          setFilterValue={setMemberFilter as any}
        />
      ) : null}
      <DataTableRangeBox
        title={t("table.filters.dateRange")}
        startValue={start}
        endValue={end}
        setStartValue={setStartValue}
        setEndValue={setEndValue}
      />
    </>
  );

  const toolbarActions = (
    <>
      <NewEntryDialog appId={appId} customerIdLock={customerIdLock} />
      {!customerIdLock && canUpdateSettings ? (
        <SettingsDialog appId={appId} />
      ) : null}
    </>
  );

  return (
    <>
      <DataTableToolbar actions={toolbarActions}>
        <DataTableSearch
          searchKey="name"
          searchQuery={searchQuery}
          setSearchQuery={setSearchQuery}
          setPage={setPage}
        />
        <ResponsiveFilterBar
          drawerTitle={t("table.filters.drawerTitle")}
          onReset={resetFilters}
          activeCount={activeFilterCount}
          sortOptions={waitlistSortOptions}
          sortSchemaDefault={searchParams.sort.defaultValue}
        >
          {additionalFilters}
        </ResponsiveFilterBar>
        <DataTableResetFilter
          isFilterActive={isAnyFilterActive}
          onReset={resetFilters}
        />
      </DataTableToolbar>
      <SelectionActionBar count={rowSelection.length}>
        <DismissSelectedWaitlistEntriesButton
          selected={rowSelection}
          appId={appId}
        />
      </SelectionActionBar>
    </>
  );
};
