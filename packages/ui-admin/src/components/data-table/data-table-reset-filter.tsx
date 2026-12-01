"use client";
import { useI18n } from "@hacado/i18n/client";
import { Button } from "@hacado/ui/button";
import { FilterX } from "lucide-react";

type DataTableResetFilterProps = {
  isFilterActive: boolean;
  onReset: () => void;
};

export function DataTableResetFilter({
  isFilterActive,
  onReset,
}: DataTableResetFilterProps) {
  const t = useI18n("ui");

  return (
    <>
      {isFilterActive ? (
        <Button variant="outline" size="sm" onClick={onReset} className="z-[1]">
          <span className="max-md:hidden">{t("dataTable.resetFilters")}</span>
          <span className="md:hidden">
            <FilterX size={16} />
          </span>
        </Button>
      ) : null}
    </>
  );
}
