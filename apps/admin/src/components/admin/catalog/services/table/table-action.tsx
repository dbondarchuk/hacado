"use client";

import { servicesSearchParams } from "@hacado/api-sdk/admin/search-params/services";
import { ResponsiveFilterBar } from "@hacado/ui-admin-kit/data-table";
import { useAuth } from "@hacado/ui-admin/context";
import {
  DataTableResetFilter,
  DataTableSearch,
  DataTableToolbar,
  useSelectedRowsStore,
} from "@hacado/ui-admin/data-table";
import { SelectionActionBar } from "@hacado/ui-admin/selection-action-bar";
import { hasPermission } from "@hacado/utils/permissions";
import React from "react";
import { serviceSortOptions } from "./columns";
import { DeleteSelectedServicesButton } from "./delete-selected";
import { useAddonsTableFilters } from "./use-table-filters";

export function ServicesTableAction({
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
  } = useAddonsTableFilters();

  const { rowSelection } = useSelectedRowsStore();
  const { user } = useAuth();
  const canDelete = hasPermission(user, "service", "delete");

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
          sortOptions={serviceSortOptions}
          sortSchemaDefault={servicesSearchParams.sort.defaultValue}
        >
          {null}
        </ResponsiveFilterBar>
        <DataTableResetFilter
          isFilterActive={isAnyFilterActive}
          onReset={resetFilters}
        />
      </DataTableToolbar>
      {canDelete ? (
        <SelectionActionBar count={rowSelection.length}>
          <DeleteSelectedServicesButton selected={rowSelection} />
        </SelectionActionBar>
      ) : null}
    </>
  );
}
