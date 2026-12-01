"use client";

import { useI18n } from "@hacado/i18n/client";
import { Sort } from "@hacado/types/database";
import {
  ColumnSortOption,
  DataTableDrawerSortControls,
  DataTableFilterPresentationProvider,
} from "@hacado/ui-admin/data-table";
import { Badge } from "@hacado/ui/badge";
import { Button } from "@hacado/ui/button";
import { cn } from "@hacado/ui/cn";
import {
  Drawer,
  DrawerClose,
  DrawerContent,
  DrawerFooter,
  DrawerHeader,
  DrawerTitle,
  DrawerTrigger,
} from "@hacado/ui/drawer";
import { useIsMobile } from "@hacado/ui/hooks";
import { Popover, PopoverContent, PopoverTrigger } from "@hacado/ui/popover";
import { Settings2 } from "lucide-react";
import React, { useLayoutEffect, useRef, useState } from "react";

const GAP = 8;

function flattenFilters(children: React.ReactNode): React.ReactElement[] {
  const result: React.ReactElement[] = [];

  React.Children.forEach(children, (child) => {
    if (!React.isValidElement(child)) return;

    if (child.type === React.Fragment) {
      const fragment = child as React.ReactElement<{
        children?: React.ReactNode;
      }>;

      result.push(...flattenFilters(fragment.props.children));
      return;
    }

    result.push(child);
  });

  return result;
}

function fitCount(available: number, widths: number[]) {
  let used = 0;
  let count = 0;

  for (const width of widths) {
    if (width <= 0) {
      count += 1;
      continue;
    }

    const next = used + (used > 0 ? GAP : 0) + width;
    if (next > available + 1) return count;

    used = next;
    count += 1;
  }

  return count;
}

export const ResponsiveFilterBar: React.FC<{
  children: React.ReactNode;
  className?: string;
  drawerTitle?: string;
  onReset?: () => void;
  activeCount?: number;
  sortOptions?: ColumnSortOption[];
  sortSchemaDefault?: Sort;
}> = ({
  children,
  className,
  drawerTitle,
  onReset,
  activeCount,
  sortOptions,
  sortSchemaDefault,
}) => {
  const t = useI18n("admin");
  const tUi = useI18n("ui");
  const isMobile = useIsMobile();
  const filters = flattenFilters(children);
  const containerRef = useRef<HTMLDivElement>(null);
  const widthsRef = useRef<number[]>([]);
  const itemRefs = useRef<(HTMLDivElement | null)[]>([]);
  const [visibleCount, setVisibleCount] = useState(filters.length);
  const previousCount = useRef(filters.length);

  if (previousCount.current !== filters.length) {
    previousCount.current = filters.length;
    widthsRef.current = [];
    if (visibleCount !== filters.length) setVisibleCount(filters.length);
  }

  useLayoutEffect(() => {
    if (isMobile) return;

    const row = containerRef.current;
    if (!row) return;

    const update = () => {
      const widths = filters.map((_, index) => {
        const element = itemRefs.current[index];
        if (element && element.offsetWidth > 0) {
          widthsRef.current[index] = element.offsetWidth;
        }

        return widthsRef.current[index] ?? 0;
      });

      const next = fitCount(row.clientWidth, widths);
      setVisibleCount((current) => (current === next ? current : next));
    };

    update();

    const observer = new ResizeObserver(update);
    observer.observe(row);
    itemRefs.current.forEach((element) => {
      if (element) observer.observe(element);
    });

    return () => observer.disconnect();
  });

  const hasSortOptions = !!sortOptions?.length;
  if (filters.length === 0 && !hasSortOptions) return null;

  const title = drawerTitle ?? t("common.labels.filters");

  if (isMobile) {
    const badgeCount = activeCount ?? 0;

    return (
      <div className={cn("shrink-0", className)}>
        <Drawer>
          <DrawerTrigger asChild>
            <Button
              type="button"
              variant="outline"
              size="sm"
              aria-label={title}
            >
              <Settings2 size={16} />
              <span className="max-sm:sr-only">{title}</span>
              {badgeCount > 0 ? (
                <Badge
                  variant="secondary"
                  className="rounded-sm px-1 font-normal"
                >
                  {badgeCount}
                </Badge>
              ) : null}
            </Button>
          </DrawerTrigger>
          <DrawerContent
            handle
            className="inset-x-0 mx-auto max-h-[85vh] w-full max-w-lg"
          >
            <DrawerHeader className="flex flex-row items-center justify-between gap-3 text-left">
              <DrawerTitle>{title}</DrawerTitle>
              {onReset ? (
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  className="h-auto shrink-0 px-0 text-destructive hover:text-destructive"
                  onClick={onReset}
                >
                  {tUi("dataTable.resetAll")}
                </Button>
              ) : null}
            </DrawerHeader>
            <div className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto px-4 pb-2">
              {hasSortOptions ? (
                <DataTableDrawerSortControls
                  options={sortOptions}
                  sortSchemaDefault={sortSchemaDefault}
                />
              ) : null}
              {filters.length > 0 ? (
                <DataTableFilterPresentationProvider value="inline">
                  {filters.map((filter, index) => (
                    <div key={index}>{filter}</div>
                  ))}
                </DataTableFilterPresentationProvider>
              ) : null}
            </div>
            <DrawerFooter>
              <DrawerClose asChild>
                <Button type="button" className="w-full">
                  {tUi("dataTable.showResults")}
                </Button>
              </DrawerClose>
            </DrawerFooter>
          </DrawerContent>
        </Drawer>
      </div>
    );
  }

  if (filters.length === 0) return null;

  const hidden = filters.slice(visibleCount);

  return (
    <div
      className={cn(
        "relative flex min-w-0 max-w-full shrink items-center gap-2",
        className,
      )}
    >
      <div
        ref={containerRef}
        className="flex min-w-0 items-center gap-2 overflow-hidden"
      >
        {filters.slice(0, visibleCount).map((filter, index) => (
          <div
            key={index}
            ref={(node) => {
              itemRefs.current[index] = node;
            }}
            className="shrink-0"
          >
            {filter}
          </div>
        ))}
      </div>
      {hidden.length > 0 && (
        <Popover>
          <PopoverTrigger tooltip={t("common.labels.filters")} asChild>
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="shrink-0"
              aria-label={t("common.labels.filters")}
            >
              <Settings2 size={16} />
              <Badge
                variant="secondary"
                className="rounded-sm px-1 font-normal"
              >
                {hidden.length}
              </Badge>
            </Button>
          </PopoverTrigger>
          <PopoverContent
            align="end"
            className="flex max-h-[70vh] w-[min(100vw-2rem,20rem)] flex-col gap-2 overflow-y-auto"
          >
            {hidden.map((filter, index) => (
              <div key={visibleCount + index}>{filter}</div>
            ))}
          </PopoverContent>
        </Popover>
      )}
    </div>
  );
};
