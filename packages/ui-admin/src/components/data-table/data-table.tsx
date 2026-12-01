"use client";
import { baseSearchParams } from "@hacado/api-sdk/admin/search-params/base";
import { useI18n } from "@hacado/i18n/client";
import { Sort } from "@hacado/types/database";
import { Button } from "@hacado/ui/button";
import { cn } from "@hacado/ui/cn";
import { ScrollArea, ScrollBar } from "@hacado/ui/scroll-area";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@hacado/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@hacado/ui/table";
import {
  DoubleArrowLeftIcon,
  DoubleArrowRightIcon,
} from "@radix-ui/react-icons";
import {
  ColumnDef,
  ColumnSizingState,
  flexRender,
  getCoreRowModel,
  getPaginationRowModel,
  PaginationState,
  Row,
  RowSelectionState,
  SortingState,
  useReactTable,
} from "@tanstack/react-table";
import { ChevronLeftIcon, ChevronRightIcon } from "lucide-react";
import { parseAsInteger, useQueryState } from "nuqs";
import {
  type ComponentType,
  type ReactNode,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { EmptyState, type EmptyStateProps } from "../empty-state";
import { useSelectedRowsStore } from "./use-data-table-context";

function isCenteredTableColumn(columnId: string) {
  return columnId === "select" || columnId === "actions";
}

export type DataTableEmptyState = Omit<EmptyStateProps, "title"> & {
  title?: ReactNode;
};

interface DataTableProps<TData, TValue> {
  columns: ColumnDef<TData, TValue>[];
  data: TData[];
  totalItems: number;
  pageSizeOptions?: number[];
  sortSchemaDefault?: Sort;
  additionalCellProps?: Record<string, any>;
  className?: string;
  /** Client card component for mobile rows. Prefer this over a render callback so RSC parents can pass it without a wrapper. */
  MobileCard?: ComponentType<{ data: TData; row: Row<TData> }>;
  /** Override empty-state copy, icon, or action. Pass a ReactNode to replace the whole empty state. */
  emptyState?: ReactNode | DataTableEmptyState;
}

function isEmptyStateProps(
  value: ReactNode | DataTableEmptyState,
): value is DataTableEmptyState {
  return (
    !!value &&
    typeof value === "object" &&
    !Array.isArray(value) &&
    !("$$typeof" in value)
  );
}

export function DataTable<TData, TValue>({
  columns,
  data,
  totalItems,
  pageSizeOptions = [10, 20, 30, 40, 50],
  sortSchemaDefault,
  additionalCellProps,
  className,
  MobileCard,
  emptyState,
}: DataTableProps<TData, TValue>) {
  const t = useI18n("ui");
  const [currentPage, setCurrentPage] = useQueryState(
    "page",
    parseAsInteger.withOptions({ shallow: false }).withDefault(1),
  );

  const [pageSize, setPageSize] = useQueryState(
    "limit",
    parseAsInteger
      .withOptions({ shallow: false, history: "push" })
      .withDefault(10),
  );

  const paginationState = {
    pageIndex: currentPage - 1, // zero-based index for React Table
    pageSize: pageSize,
  };

  const [sort, setSort] = useQueryState(
    "sort",
    baseSearchParams.sort
      .withOptions({ shallow: false, history: "push" })
      .withDefault(sortSchemaDefault || []),
  );

  const sortingState = sort || [];

  const pageCount = Math.ceil(totalItems / pageSize);

  const handlePaginationChange = (
    updaterOrValue:
      | PaginationState
      | ((old: PaginationState) => PaginationState),
  ) => {
    const pagination =
      typeof updaterOrValue === "function"
        ? updaterOrValue(paginationState)
        : updaterOrValue;

    setCurrentPage(pagination.pageIndex + 1); // converting zero-based index to one-based
    setPageSize(pagination.pageSize);
  };

  const handleSortingChange = (
    updaterOrValue: SortingState | ((old: SortingState) => SortingState),
  ) => {
    const sorting =
      typeof updaterOrValue === "function"
        ? updaterOrValue(sortingState)
        : updaterOrValue;

    setCurrentPage(1); // converting zero-based index to one-based
    setSort(sorting);
  };

  const setRowSelection = useSelectedRowsStore(
    (state) => state.setRowSelection,
  );

  const selectionResetKey = useSelectedRowsStore(
    (state) => state.selectionResetKey,
  );

  const [colSizing, setColSizing] = useState<ColumnSizingState>({});
  const [rowSelectionState, setRowSelectionState] = useState<RowSelectionState>(
    {},
  );

  useEffect(() => {
    setRowSelectionState({});
  }, [selectionResetKey]);

  const table = useReactTable({
    data,
    columns: columns,
    pageCount: pageCount,
    state: {
      pagination: paginationState,
      sorting: sortingState,
      columnSizing: colSizing,
      rowSelection: rowSelectionState,
    },
    onPaginationChange: handlePaginationChange,
    onSortingChange: handleSortingChange,
    onRowSelectionChange: setRowSelectionState,
    enableRowSelection: true,
    getCoreRowModel: getCoreRowModel(),
    getPaginationRowModel: getPaginationRowModel(),
    manualPagination: true,
    manualFiltering: true,
    manualSorting: true,
  });

  const selected = table.getSelectedRowModel().flatRows;
  const selectedRows = useMemo(
    () => selected.map((row) => row.original),
    [selected],
  );

  useEffect(() => {
    setRowSelection(selectedRows);
  }, [selectedRows, setRowSelection]);

  const tableContainerRef = useRef<HTMLDivElement>(null);
  const rows = table.getRowModel().rows;
  const hasRows = !!rows?.length;
  const hasMobileCards = !!MobileCard;

  const resolvedEmptyState = (() => {
    if (emptyState == null) {
      return (
        <EmptyState
          title={t("dataTable.empty.title")}
          description={t("dataTable.empty.description")}
        />
      );
    }

    if (isEmptyStateProps(emptyState)) {
      return (
        <EmptyState
          title={emptyState.title ?? t("dataTable.empty.title")}
          description={
            emptyState.description ?? t("dataTable.empty.description")
          }
          icon={emptyState.icon}
          action={emptyState.action}
          className={emptyState.className}
        />
      );
    }

    return emptyState;
  })();

  return (
    <div className="flex min-h-0 flex-1 flex-col space-y-4">
      {!hasRows ? (
        <div className="flex min-h-0 flex-1 flex-col justify-start overflow-y-auto">
          {resolvedEmptyState}
        </div>
      ) : (
        <>
          {hasMobileCards ? (
            <div className="relative min-h-0 flex-1 md:hidden">
              <div
                className={cn(
                  "absolute inset-0 flex flex-col gap-3 overflow-y-auto",
                  className,
                )}
              >
                {rows.map((row) => (
                  <div key={row.id}>
                    <MobileCard data={row.original} row={row} />
                  </div>
                ))}
              </div>
            </div>
          ) : null}

          <div
            className={cn(
              "relative min-h-0 flex-1",
              hasMobileCards && "hidden md:flex",
            )}
            ref={tableContainerRef}
          >
            <div
              className={cn(
                "absolute bottom-0 left-0 right-0 top-0 flex overflow-scroll rounded-md border md:overflow-auto",
                className,
              )}
            >
              <ScrollArea className="flex-1">
                <Table>
                  <TableHeader>
                    {table.getHeaderGroups().map((headerGroup) => (
                      <TableRow key={headerGroup.id}>
                        {headerGroup.headers.map((header) => (
                          <TableHead
                            key={header.id}
                            className={cn(
                              "relative group/thead",
                              isCenteredTableColumn(header.column.id) &&
                                "text-center",
                            )}
                          >
                            {header.isPlaceholder
                              ? null
                              : flexRender(
                                  header.column.columnDef.header,
                                  header.getContext(),
                                )}
                          </TableHead>
                        ))}
                      </TableRow>
                    ))}
                  </TableHeader>
                  <TableBody>
                    {rows.map((row) => (
                      <TableRow
                        key={row.id}
                        data-state={row.getIsSelected() && "selected"}
                      >
                        {row.getVisibleCells().map((cell) => (
                          <TableCell
                            key={cell.id}
                            className={cn(
                              isCenteredTableColumn(cell.column.id) &&
                                "text-center [&>*]:mx-auto",
                              cell.column.getIsResizing() &&
                                "border-r border-dashed",
                            )}
                          >
                            {flexRender(cell.column.columnDef.cell, {
                              ...cell.getContext(),
                              ...(additionalCellProps ?? {}),
                            })}
                          </TableCell>
                        ))}
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
                <ScrollBar orientation="horizontal" />
              </ScrollArea>
            </div>
          </div>
        </>
      )}

      <div className="flex flex-col gap-2 py-2 sm:flex-row sm:items-center sm:justify-between sm:gap-4">
        <div className="text-sm text-muted-foreground">
          {totalItems > 0 ? (
            <>
              <span className="font-medium text-foreground">
                {t("dataTable.page", {
                  page: paginationState.pageIndex + 1,
                })}
              </span>
              <span className="mx-1.5">·</span>
              <span>
                {t("dataTable.showingEntries", {
                  start:
                    paginationState.pageIndex * paginationState.pageSize + 1,
                  end: Math.min(
                    (paginationState.pageIndex + 1) * paginationState.pageSize,
                    totalItems,
                  ),
                  total: totalItems,
                })}
              </span>
            </>
          ) : (
            t("dataTable.noEntriesFound")
          )}
        </div>
        <div className="flex w-full items-center justify-between gap-2 sm:w-auto sm:justify-end sm:gap-6 lg:gap-8">
          <div className="flex items-center space-x-2">
            <p className="whitespace-nowrap text-sm font-medium">
              {t("dataTable.rowsPerPage")}
            </p>
            <Select
              value={`${paginationState.pageSize}`}
              onValueChange={(value) => {
                table.setPageSize(Number(value));
              }}
            >
              <SelectTrigger className="h-8 w-[80px]">
                <SelectValue placeholder={paginationState.pageSize} />
              </SelectTrigger>
              <SelectContent side="top">
                {pageSizeOptions.map((pageSize) => (
                  <SelectItem key={pageSize} value={`${pageSize}`}>
                    {pageSize}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="flex items-center gap-2">
            <div className="flex items-center space-x-2">
              <Button
                aria-label={t("dataTable.goToFirstPage")}
                variant="outline"
                className="hidden h-8 w-8 p-0 lg:flex"
                onClick={() => table.setPageIndex(0)}
                disabled={!table.getCanPreviousPage()}
              >
                <DoubleArrowLeftIcon className="h-4 w-4" aria-hidden="true" />
              </Button>
              <Button
                aria-label={t("dataTable.goToPreviousPage")}
                variant="outline"
                className="h-8 w-8 p-0"
                onClick={() => table.previousPage()}
                disabled={!table.getCanPreviousPage()}
              >
                <ChevronLeftIcon className="h-4 w-4" aria-hidden="true" />
              </Button>
              <Button
                aria-label={t("dataTable.goToNextPage")}
                variant="outline"
                className="h-8 w-8 p-0"
                onClick={() => table.nextPage()}
                disabled={!table.getCanNextPage()}
              >
                <ChevronRightIcon className="h-4 w-4" aria-hidden="true" />
              </Button>
              <Button
                aria-label={t("dataTable.goToLastPage")}
                variant="outline"
                className="hidden h-8 w-8 p-0 lg:flex"
                onClick={() => table.setPageIndex(table.getPageCount() - 1)}
                disabled={!table.getCanNextPage()}
              >
                <DoubleArrowRightIcon className="h-4 w-4" aria-hidden="true" />
              </Button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
