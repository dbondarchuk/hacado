"use client";

import { AutoSkeleton } from "@hacado/ui/auto-skeleton";
import { cn } from "@hacado/ui/cn";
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

export function DataTableSkeleton({
  columnCount = 1,
  rowCount = 10,
  searchableColumnCount = 0,
  filterableColumnCount = 0,
  showViewOptions = false,
  MobileRow,
}: {
  columnCount?: number;
  rowCount?: number;
  searchableColumnCount?: number;
  filterableColumnCount?: number;
  showViewOptions?: boolean;
  /** Structural prototype for mobile card skeletons (AutoSkeleton). */
  MobileRow?: ComponentType;
}) {
  const hasMobileRows = !!MobileRow;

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

      {hasMobileRows ? (
        <div className="relative min-h-0 flex-1 md:hidden">
          <AutoSkeleton loading>
            <div className="flex flex-col gap-3">
              {Array.from({ length: rowCount }).map((_, i) => (
                <MobileRow key={i} />
              ))}
            </div>
          </AutoSkeleton>
        </div>
      ) : null}

      <div
        className={cn(
          "relative min-h-0 flex-1 rounded-md border",
          hasMobileRows ? "hidden md:flex" : "flex",
        )}
      >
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
