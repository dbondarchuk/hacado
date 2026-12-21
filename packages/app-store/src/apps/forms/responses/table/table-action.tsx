"use client";

import { useI18n } from "@hacado/i18n/client";
import { ResponsiveFilterBar } from "@hacado/ui-admin-kit/data-table";
import { useAuth } from "@hacado/ui-admin/context";
import {
  CustomersDataTableAsyncFilterBox,
  DataTableRangeBox,
  DataTableResetFilter,
  DataTableSearch,
  DataTableToolbar,
  TableToolbarActionLabel,
  useSelectedRowsStore,
} from "@hacado/ui-admin/data-table";
import { SelectionActionBar } from "@hacado/ui-admin/selection-action-bar";
import { Button } from "@hacado/ui/button";
import { hasPermission } from "@hacado/utils/permissions";
import { Plus } from "lucide-react";
import { useRouter } from "next/navigation";
import React, { useState } from "react";
import {
  FormsAdminKeys,
  FormsAdminNamespace,
  formsAdminNamespace,
} from "../../translations/types";
import { SelectFormDialog } from "../components/select-form-dialog";
import { responseSortOptions } from "./columns";
import { DeleteSelectedFormResponsesButton } from "./delete-selected";
import { FormsDataTableAsyncFilterBox } from "./forms-data-table-async-filter-box";
import { ReassignSelectedFormResponsesButton } from "./reassign-selected";
import { searchParams } from "./search-params";
import { useResponsesTableFilters } from "./use-table-filters";

export const ResponsesTableAction: React.FC<{
  appId: string;
  /** When set, customer filter is hidden and new response link includes this customer and returnUrl. */
  customerIdLock?: string;
  disableNewResponseLink?: boolean;
  /** When set with customerIdLock, redirect here after creating a new response. */
  returnUrl?: string;
}> = ({ appId, customerIdLock, disableNewResponseLink, returnUrl }) => {
  const { user } = useAuth();
  const canEdit = hasPermission(user, "page", "update");
  const { rowSelection } = useSelectedRowsStore();
  const router = useRouter();
  const [selectFormOpen, setSelectFormOpen] = useState(false);
  const {
    isAnyFilterActive,
    resetFilters,
    searchQuery,
    setSearchQuery,
    setPage,
    formIdFilter,
    setFormIdFilter,
    customerIdFilter,
    setCustomerIdFilter,
    start,
    setStartValue,
    end,
    setEndValue,
  } = useResponsesTableFilters();

  const t = useI18n<FormsAdminNamespace, FormsAdminKeys>(formsAdminNamespace);

  const handleSelectFormForNew = (formId: string) => {
    const params = new URLSearchParams({ formId });
    if (customerIdLock) params.set("customerId", customerIdLock);
    if (returnUrl) params.set("returnUrl", returnUrl);
    router.push(`/dashboard/forms/responses/new?${params.toString()}`);
  };

  const selectedFormId =
    formIdFilter?.length === 1 ? formIdFilter[0] : undefined;

  const additionalFilters = (
    <>
      {canEdit ? (
        <FormsDataTableAsyncFilterBox
          appId={appId}
          filterKey="formId"
          filterValue={formIdFilter}
          setFilterValue={setFormIdFilter}
        />
      ) : null}
      {!customerIdLock && (
        <CustomersDataTableAsyncFilterBox
          filterKey="customerId"
          title={t("responses.table.filters.customer")}
          filterValue={customerIdFilter}
          setFilterValue={setCustomerIdFilter}
        />
      )}
      <DataTableRangeBox
        startValue={start}
        endValue={end}
        setStartValue={setStartValue}
        setEndValue={setEndValue}
      />
    </>
  );

  const toolbarActions =
    canEdit && !disableNewResponseLink ? (
      <Button
        onClick={() => setSelectFormOpen(true)}
        variant="default"
        size="sm"
        aria-label={t("responses.table.actions.create")}
      >
        <Plus size={16} />
        <TableToolbarActionLabel>
          {t("responses.table.actions.create")}
        </TableToolbarActionLabel>
      </Button>
    ) : null;

  return (
    <>
      <DataTableToolbar actions={toolbarActions}>
        <DataTableSearch
          searchKey="search"
          searchQuery={searchQuery}
          setSearchQuery={setSearchQuery}
          setPage={setPage}
        />
        <ResponsiveFilterBar
          onReset={resetFilters}
          sortOptions={responseSortOptions}
          sortSchemaDefault={searchParams.sort.defaultValue}
        >
          {additionalFilters}
        </ResponsiveFilterBar>
        <DataTableResetFilter
          isFilterActive={isAnyFilterActive}
          onReset={resetFilters}
        />
      </DataTableToolbar>
      {canEdit ? (
        <SelectionActionBar
          count={rowSelection.length}
          primary={
            <DeleteSelectedFormResponsesButton
              selected={rowSelection}
              appId={appId}
            />
          }
        >
          <ReassignSelectedFormResponsesButton
            selected={rowSelection}
            appId={appId}
          />
        </SelectionActionBar>
      ) : null}
      <SelectFormDialog
        appId={appId}
        open={selectFormOpen}
        onOpenChange={setSelectFormOpen}
        onSelect={handleSelectFormForNew}
        selectedFormId={selectedFormId}
      />
    </>
  );
};
