"use client";

import { customersSearchParams } from "@hacado/api-sdk/admin/search-params/customers";
import { useI18n } from "@hacado/i18n/client";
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
import { customerSortOptions } from "./columns";
import { DeleteSelectedCustomersButton } from "./delete-selected";
import { MergeSelectedCustomersButton } from "./merge-selected";
import { useCustomersTableFilters } from "./use-table-filters";

export function CustomersTableAction({
  actions,
}: {
  actions?: React.ReactNode;
}) {
  const t = useI18n("admin");
  const {
    isAnyFilterActive,
    resetFilters,
    searchQuery,
    setPage,
    setSearchQuery,
  } = useCustomersTableFilters();

  const { rowSelection } = useSelectedRowsStore();
  const { user } = useAuth();
  const canDelete = hasPermission(user, "customer", "delete");
  const canMerge = hasPermission(user, "customer", "merge");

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
          drawerTitle={t("customers.table.filters.drawerTitle")}
          onReset={resetFilters}
          activeCount={isAnyFilterActive ? 1 : 0}
          sortOptions={customerSortOptions}
          sortSchemaDefault={customersSearchParams.sort.defaultValue}
        >
          {null}
        </ResponsiveFilterBar>
        <DataTableResetFilter
          isFilterActive={isAnyFilterActive}
          onReset={resetFilters}
        />
      </DataTableToolbar>
      {canDelete || canMerge ? (
        <SelectionActionBar
          count={rowSelection.length}
          primary={
            canDelete ? (
              <DeleteSelectedCustomersButton selected={rowSelection} />
            ) : undefined
          }
        >
          {canMerge ? (
            <MergeSelectedCustomersButton selected={rowSelection} />
          ) : null}
        </SelectionActionBar>
      ) : null}
    </>
  );
}
