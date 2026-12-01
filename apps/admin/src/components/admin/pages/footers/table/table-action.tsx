"use client";

import { pageFootersSearchParams } from "@hacado/api-sdk/admin/search-params/pages";
import { ResponsiveFilterBar } from "@hacado/ui-admin-kit/data-table";
import {
  DataTableResetFilter,
  DataTableSearch,
  DataTableToolbar,
  useSelectedRowsStore,
} from "@hacado/ui-admin/data-table";
import { SelectionActionBar } from "@hacado/ui-admin/selection-action-bar";
import React from "react";
import { pageFooterSortOptions } from "./columns";
import { DeleteSelectedPageFootersButton } from "./delete-selected";
import { usePageFootersTableFilters } from "./use-table-filters";

export function PageFootersTableAction({
  actions,
}: {
  actions?: React.ReactNode;
}) {
  const {
    isAnyFilterActive,
    resetFilters,
    searchQuery,
    setPage,
    setSearchQuery,
  } = usePageFootersTableFilters();

  const { rowSelection } = useSelectedRowsStore();

  return (
    <>
      <DataTableToolbar actions={actions}>
        <DataTableSearch
          searchKey="name"
          searchQuery={searchQuery}
          setSearchQuery={setSearchQuery}
          setPage={setPage}
        />
        <ResponsiveFilterBar
          onReset={resetFilters}
          sortOptions={pageFooterSortOptions}
          sortSchemaDefault={pageFootersSearchParams.sort.defaultValue}
        >
          {null}
        </ResponsiveFilterBar>
        <DataTableResetFilter
          isFilterActive={isAnyFilterActive}
          onReset={resetFilters}
        />
      </DataTableToolbar>
      <SelectionActionBar count={rowSelection.length}>
        <DeleteSelectedPageFootersButton selected={rowSelection} />
      </SelectionActionBar>
    </>
  );
}
