"use client";

import { AutoSkeleton } from "@hacado/ui/auto-skeleton";
import { ScrollArea, ScrollBar } from "@hacado/ui/scroll-area";
import { Skeleton } from "@hacado/ui/skeleton";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@hacado/ui/table";
import { type ComponentType } from "react";

function DefaultMobileRowSkeleton() {
  return (
    <div className="flex flex-col gap-3 rounded-xl border bg-background p-4">
      <div className="flex items-start justify-between gap-3">
        <p className="text-sm text-muted-foreground">
          Mon, Jan 1 ·{" "}
          <span className="font-semibold text-foreground">10:00 AM</span>
        </p>
        <span className="rounded-full px-2 py-0.5 text-xs">Status</span>
      </div>
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0 flex-1">
          <p className="text-base font-semibold">Primary title</p>
          <p className="mt-0.5 text-sm text-muted-foreground">
            Secondary detail line
          </p>
        </div>
        <p className="shrink-0 text-base font-semibold tabular-nums">$00.00</p>
      </div>
      <div className="flex items-center justify-between gap-2 border-t pt-3">
        <div className="flex items-center gap-1.5 text-sm text-muted-foreground">
          <div className="size-5 shrink-0 rounded-full bg-muted" />
          <span>Meta · detail</span>
        </div>
        <span className="rounded-md px-1.5 py-0.5 text-xs">Tag</span>
      </div>
    </div>
  );
}

export function DataTableSkeleton({
  columnCount = 1,
  rowCount = 10,
  searchableColumnCount = 0,
  filterableColumnCount = 0,
  showViewOptions = false,
  MobileRow = DefaultMobileRowSkeleton,
}: {
  columnCount?: number;
  rowCount?: number;
  searchableColumnCount?: number;
  filterableColumnCount?: number;
  showViewOptions?: boolean;
  /** Structural prototype for mobile card skeletons (AutoSkeleton). */
  MobileRow?: ComponentType;
}) {
  return (
    <div className="flex min-h-0 flex-1 flex-col space-y-3 overflow-auto">
      {searchableColumnCount > 0 || filterableColumnCount > 0 ? (
        <div className="flex w-full items-center justify-between space-x-2 overflow-auto p-1">
          <div className="flex flex-1 items-center space-x-2 space-y-4">
            {searchableColumnCount > 0
              ? Array.from({ length: searchableColumnCount }).map((_, i) => (
                  <Skeleton key={i} className="h-10 w-[150px] lg:w-[250px]" />
                ))
              : null}
            {filterableColumnCount > 0
              ? Array.from({ length: filterableColumnCount }).map((_, i) => (
                  <Skeleton key={i} className="h-10 w-[80px] border-dashed" />
                ))
              : null}
          </div>
          {showViewOptions ? (
            <Skeleton className="ml-auto hidden h-7 w-[80px] lg:flex" />
          ) : null}
        </div>
      ) : null}

      <div className="relative min-h-0 flex-1 md:hidden">
        <AutoSkeleton loading>
          <div className="flex flex-col gap-3">
            {Array.from({ length: rowCount }).map((_, i) => (
              <MobileRow key={i} />
            ))}
          </div>
        </AutoSkeleton>
      </div>

      <div className="relative hidden min-h-0 flex-1 rounded-md border md:flex">
        <div className="absolute bottom-0 left-0 right-0 top-0 flex">
          <ScrollArea className="flex flex-1">
            <Table>
              <TableHeader>
                {Array.from({ length: 1 }).map((_, i) => (
                  <TableRow key={i} className="hover:bg-transparent">
                    {Array.from({ length: columnCount }).map((_, j) => (
                      <TableHead key={j}>
                        <Skeleton className="h-8 w-full" />
                      </TableHead>
                    ))}
                  </TableRow>
                ))}
              </TableHeader>
              <TableBody>
                {Array.from({ length: rowCount }).map((_, i) => (
                  <TableRow key={i} className="hover:bg-transparent">
                    {Array.from({ length: columnCount }).map((_, j) => (
                      <TableCell key={j}>
                        <Skeleton className="h-8 w-full" />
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

      <div className="flex flex-col gap-2 px-2 py-1 sm:flex-row sm:items-center sm:justify-between sm:gap-4">
        <Skeleton className="h-8 w-40" />
        <div className="flex w-full items-center justify-between gap-2 sm:w-auto sm:justify-end sm:gap-6">
          <div className="flex items-center space-x-2">
            <Skeleton className="h-8 w-24" />
            <Skeleton className="h-8 w-[80px]" />
          </div>
          <div className="flex items-center gap-2">
            <Skeleton className="hidden h-8 w-20 sm:block" />
            <div className="flex items-center space-x-2">
              <Skeleton className="hidden size-8 lg:block" />
              <Skeleton className="size-8" />
              <Skeleton className="size-8" />
              <Skeleton className="hidden size-8 lg:block" />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
