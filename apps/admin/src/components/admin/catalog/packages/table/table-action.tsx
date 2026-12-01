"use client";

import { packagesSearchParams } from "@hacado/api-sdk/admin/search-params/packages";
import { ResponsiveFilterBar } from "@hacado/ui-admin-kit/data-table";
import {
  DataTableResetFilter,
  DataTableSearch,
  DataTableToolbar,
} from "@hacado/ui-admin/data-table";
import React from "react";
import { packageSortOptions } from "./columns";
import { usePackagesTableFilters } from "./use-table-filters";

export function PackagesTableAction({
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
  } = usePackagesTableFilters();

  return (
    <DataTableToolbar actions={actions}>
      <DataTableSearch
        searchKey="name"
        searchQuery={searchQuery}
        setSearchQuery={setSearchQuery}
        setPage={setPage}
      />
      <ResponsiveFilterBar
        onReset={resetFilters}
        sortOptions={packageSortOptions}
        sortSchemaDefault={packagesSearchParams.sort.defaultValue}
      >
        {null}
      </ResponsiveFilterBar>
      <DataTableResetFilter
        isFilterActive={isAnyFilterActive}
        onReset={resetFilters}
      />
    </DataTableToolbar>
  );
}
