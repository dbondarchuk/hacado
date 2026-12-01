import { I18nKey, I18nNamespaces, useI18n } from "@hacado/i18n/client";
import { Button } from "@hacado/ui/button";
import { cn } from "@hacado/ui/cn";
import {
  ColumnDef,
  HeaderContext,
  Row,
  SortDirection,
} from "@tanstack/react-table";
import {
  ArrowDown10,
  ArrowDownWideNarrow,
  ArrowDownZA,
  ArrowUp01,
  ArrowUpAZ,
  ArrowUpDown,
  ArrowUpWideNarrow,
  CalendarArrowDown,
  CalendarArrowUp,
  ClockArrowDown,
  ClockArrowUp,
  type LucideIcon,
} from "lucide-react";

export type SortingFieldType =
  | "number"
  | "string"
  | "date"
  | "time"
  | "default";

export type DataTableSortMeta = {
  sortTitle: string;
  sortType: SortingFieldType;
  sortNamespace: string;
};

type SortingState = "false" | SortDirection;

export const sortIcons: Record<
  SortingFieldType,
  Record<SortingState, LucideIcon>
> = {
  default: {
    asc: ArrowUpWideNarrow,
    desc: ArrowDownWideNarrow,
    false: ArrowUpDown,
  },
  number: {
    asc: ArrowUp01,
    desc: ArrowDown10,
    false: ArrowUpDown,
  },
  string: {
    asc: ArrowUpAZ,
    desc: ArrowDownZA,
    false: ArrowUpDown,
  },
  date: {
    asc: CalendarArrowUp,
    desc: CalendarArrowDown,
    false: ArrowUpDown,
  },
  time: {
    asc: ClockArrowUp,
    desc: ClockArrowDown,
    false: ArrowUpDown,
  },
};

export const tableSortHeader = <
  T extends I18nNamespaces,
  CustomKeys extends string | undefined = undefined,
>(
  title: I18nKey<T, CustomKeys>,
  type: SortingFieldType = "default",
  i18nNamespace: T = "ui" as T,
) => {
  const TableHeader = ({ column }: HeaderContext<any, any>) => {
    const t = useI18n<T, CustomKeys>(i18nNamespace);
    const ButtonIcon = sortIcons[type][column.getIsSorted() || "false"];
    return (
      <Button
        type="button"
        variant="ghost"
        size="none"
        className={cn(
          "h-auto justify-start gap-1 rounded-none p-0 text-sm font-medium text-muted-foreground [&>svg]:size-3.5",
          "hover:bg-transparent hover:text-foreground",
          "active:bg-transparent",
          "focus-visible:bg-transparent focus-visible:ring-0 focus-visible:ring-offset-0",
          column.getIsSorted() &&
            "underline text-foreground font-semibold hover:text-foreground/80",
        )}
        onClick={() => column.toggleSorting(column.getIsSorted() === "asc")}
      >
        {t(title)}
        <ButtonIcon />
      </Button>
    );
  };

  return TableHeader;
};

export function tableSortMeta<
  T extends I18nNamespaces,
  CustomKeys extends string | undefined = undefined,
>(
  title: I18nKey<T, CustomKeys>,
  type: SortingFieldType = "default",
  i18nNamespace: T = "ui" as T,
): DataTableSortMeta {
  return {
    sortTitle: title as string,
    sortType: type,
    sortNamespace: i18nNamespace,
  };
}

export function sortableColumnFields<
  T extends I18nNamespaces,
  CustomKeys extends string | undefined = undefined,
>(
  title: I18nKey<T, CustomKeys>,
  type: SortingFieldType = "default",
  i18nNamespace: T = "ui" as T,
) {
  return {
    header: tableSortHeader(title, type, i18nNamespace),
    meta: tableSortMeta(title, type, i18nNamespace),
    sortingFn: tableSortNoopFunction,
  };
}

export type ColumnSortOption = {
  id: string;
  title: string;
  type: SortingFieldType;
  namespace: string;
};

export function getColumnSortOptions<TData>(
  columns: ColumnDef<TData, any>[],
): ColumnSortOption[] {
  const options: ColumnSortOption[] = [];

  for (const column of columns) {
    if (column.enableSorting === false) continue;

    const id =
      column.id ?? ("accessorKey" in column ? column.accessorKey : undefined);

    if (typeof id !== "string" || !id) continue;

    const meta = column.meta as DataTableSortMeta | undefined;
    if (!meta?.sortTitle) continue;

    options.push({
      id,
      title: meta.sortTitle,
      type: meta.sortType ?? "default",
      namespace: meta.sortNamespace ?? "ui",
    });
  }

  return options;
}

export const tableSortNoopFunction = (
  rowA: Row<any>,
  rowB: Row<any>,
  columnId: string,
): number => {
  return rowA.index - rowB.index;
};
