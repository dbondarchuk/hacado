"use client";

import { baseSearchParams } from "@hacado/api-sdk/admin/search-params/base";
import { I18nNamespaces, useI18n } from "@hacado/i18n/client";
import { Sort } from "@hacado/types/database";
import { Button } from "@hacado/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@hacado/ui/select";
import { ArrowDownWideNarrow, ArrowUpWideNarrow } from "lucide-react";
import { parseAsInteger, useQueryState } from "nuqs";
import { ColumnSortOption } from "./data-table-sort-header";

const NONE_VALUE = "__none__";

export function DataTableDrawerSortControls({
  options,
  sortSchemaDefault,
}: {
  options: ColumnSortOption[];
  sortSchemaDefault?: Sort;
}) {
  const t = useI18n("ui");
  const [sort, setSort] = useQueryState(
    "sort",
    baseSearchParams.sort
      .withOptions({ shallow: false, history: "push" })
      .withDefault(sortSchemaDefault || []),
  );

  const [, setPage] = useQueryState(
    "page",
    parseAsInteger.withOptions({ shallow: false }).withDefault(1),
  );

  if (options.length === 0) return null;

  const current = sort?.[0];
  const currentId = current?.id ?? NONE_VALUE;
  const currentDesc = !!current?.desc;

  const applySort = (id: string, desc: boolean) => {
    void setPage(1);

    if (id === NONE_VALUE) {
      void setSort([]);
      return;
    }

    void setSort([{ id, desc }]);
  };

  return (
    <div className="flex flex-col gap-2">
      <span className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
        {t("dataTable.sortBy")}
      </span>
      <div className="flex gap-2">
        <Select
          value={currentId}
          onValueChange={(value) => applySort(value, currentDesc)}
        >
          <SelectTrigger className="h-9 flex-1">
            <SelectValue placeholder={t("dataTable.sort")} />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value={NONE_VALUE}>
              {t("dataTable.clearSort")}
            </SelectItem>
            {options.map((option) => (
              <SortSelectItem key={option.id} option={option} />
            ))}
          </SelectContent>
        </Select>
        <div className="flex shrink-0 gap-1">
          <Button
            type="button"
            variant={!currentDesc && current ? "default" : "outline"}
            size="sm"
            className="h-9 w-9 px-0"
            disabled={!current}
            aria-label={t("dataTable.sortAscending")}
            onClick={() => current && applySort(current.id, false)}
          >
            <ArrowUpWideNarrow className="size-4" />
          </Button>
          <Button
            type="button"
            variant={currentDesc && current ? "default" : "outline"}
            size="sm"
            className="h-9 w-9 px-0"
            disabled={!current}
            aria-label={t("dataTable.sortDescending")}
            onClick={() => current && applySort(current.id, true)}
          >
            <ArrowDownWideNarrow className="size-4" />
          </Button>
        </div>
      </div>
    </div>
  );
}

function SortSelectItem({ option }: { option: ColumnSortOption }) {
  const t = useI18n(option.namespace as I18nNamespaces);

  return <SelectItem value={option.id}>{t(option.title as never)}</SelectItem>;
}
