"use client";

import { pageHeadersSearchParams } from "@hacado/api-sdk/admin/search-params/pages";
import { ResponsiveFilterBar } from "@hacado/ui-admin-kit/data-table";
import {
  DataTableResetFilter,
  DataTableSearch,
  DataTableToolbar,
  useSelectedRowsStore,
} from "@hacado/ui-admin/data-table";
import { SelectionActionBar } from "@hacado/ui-admin/selection-action-bar";
import React from "react";
import { pageHeaderSortOptions } from "./columns";
import { DeleteSelectedPageHeadersButton } from "./delete-selected";
import { usePageHeadersTableFilters } from "./use-table-filters";

export function PageHeadersTableAction({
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
  } = usePageHeadersTableFilters();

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
          sortOptions={pageHeaderSortOptions}
          sortSchemaDefault={pageHeadersSearchParams.sort.defaultValue}
        >
          {null}
        </ResponsiveFilterBar>
        <DataTableResetFilter
          isFilterActive={isAnyFilterActive}
          onReset={resetFilters}
        />
      </DataTableToolbar>
      <SelectionActionBar count={rowSelection.length}>
        <DeleteSelectedPageHeadersButton selected={rowSelection} />
      </SelectionActionBar>
    </>
  );
}
