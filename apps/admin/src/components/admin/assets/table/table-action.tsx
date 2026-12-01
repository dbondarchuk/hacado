"use client";

import { assetsSearchParams } from "@hacado/api-sdk/admin/search-params/assets";
import { useI18n } from "@hacado/i18n/client";
import { ResponsiveFilterBar } from "@hacado/ui-admin-kit/data-table";
import {
  CustomersDataTableAsyncFilterBox,
  DataTableFilterBox,
  DataTableResetFilter,
  DataTableSearch,
  DataTableToolbar,
  useSelectedRowsStore,
} from "@hacado/ui-admin/data-table";
import { SelectionActionBar } from "@hacado/ui-admin/selection-action-bar";
import React from "react";
import { assetSortOptions } from "./columns";
import { DeleteSelectedAssetsButton } from "./delete-selected-button";
import { useAssetsTableFilters } from "./use-table-filters";

export const AssetsTableAction: React.FC<{
  showCustomerFilter?: boolean;
  className?: string;
  onDelete?: () => void;
  /** When false, hide bulk delete (e.g. staff viewing customer files). Default true. */
  allowDelete?: boolean;
  actions?: React.ReactNode;
}> = ({
  showCustomerFilter,
  className,
  onDelete,
  allowDelete = true,
  actions,
}) => {
  const {
    isAnyFilterActive,
    resetFilters,
    searchQuery,
    setPage,
    setSearchQuery,
    customerFilter,
    setCustomerFilter,
    visibilityFilter,
    setVisibilityFilter,
    STATUS_OPTIONS,
  } = useAssetsTableFilters();

  const { rowSelection } = useSelectedRowsStore();
  const t = useI18n("admin");

  const additionalFilters = (
    <>
      <DataTableFilterBox
        filterKey="visibility"
        title={t("assets.table.filters.visibility")}
        options={STATUS_OPTIONS}
        setFilterValue={setVisibilityFilter}
        filterValue={visibilityFilter ?? []}
      />
      {showCustomerFilter ? (
        <CustomersDataTableAsyncFilterBox
          filterValue={customerFilter}
          setFilterValue={setCustomerFilter}
        />
      ) : null}
    </>
  );

  return (
    <>
      <DataTableToolbar actions={actions} className={className}>
        <DataTableSearch
          searchKey="name"
          searchQuery={searchQuery}
          setSearchQuery={setSearchQuery}
          setPage={setPage}
        />
        <ResponsiveFilterBar
          onReset={resetFilters}
          sortOptions={assetSortOptions}
          sortSchemaDefault={assetsSearchParams.sort.defaultValue}
        >
          {additionalFilters}
        </ResponsiveFilterBar>
        <DataTableResetFilter
          isFilterActive={isAnyFilterActive}
          onReset={resetFilters}
        />
      </DataTableToolbar>
      {allowDelete ? (
        <SelectionActionBar count={rowSelection.length}>
          <DeleteSelectedAssetsButton
            selected={rowSelection}
            onDelete={onDelete}
          />
        </SelectionActionBar>
      ) : null}
    </>
  );
};
