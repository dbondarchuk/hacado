"use client";

import {
  ASSETS_TABLE_IS_PRIVATE_DEFAULT,
  assetsSearchParams,
} from "@hacado/api-sdk/admin/search-params/assets";
import { useI18n } from "@hacado/i18n/client";
import { useQueryState } from "nuqs";
import { useCallback, useMemo } from "react";

export function useAssetsTableFilters() {
  const t = useI18n("admin");

  const STATUS_OPTIONS = [false, true].map((value) => ({
    value,
    label: value
      ? t("assets.table.filters.private")
      : t("assets.table.filters.public"),
  }));

  const [searchQuery, setSearchQuery] = useQueryState(
    "search",
    assetsSearchParams.search
      .withOptions({ shallow: false, throttleMs: 1000 })
      .withDefault(""),
  );

  const [page, setPage] = useQueryState("page", assetsSearchParams.page);

  const [customerFilter, setCustomerFilter] = useQueryState(
    "customerId",
    assetsSearchParams.customerId.withOptions({ shallow: false }),
  );

  const [visibilityFilter, setVisibilityFilter] = useQueryState(
    "isPrivate",
    assetsSearchParams.isPrivate
      .withOptions({ shallow: false })
      .withDefault(ASSETS_TABLE_IS_PRIVATE_DEFAULT),
  );

  const resetFilters = useCallback(() => {
    setSearchQuery(null);
    setCustomerFilter(null);
    setVisibilityFilter(null);

    setPage(1);
  }, [setSearchQuery, setPage, setCustomerFilter, setVisibilityFilter]);

  const isAnyFilterActive = useMemo(() => {
    return (
      !!searchQuery ||
      JSON.stringify(visibilityFilter) !==
        JSON.stringify(ASSETS_TABLE_IS_PRIVATE_DEFAULT)
    );
  }, [searchQuery, visibilityFilter]);

  return {
    searchQuery,
    setSearchQuery,
    page,
    setPage,
    resetFilters,
    isAnyFilterActive,
    customerFilter,
    setCustomerFilter,
    visibilityFilter,
    setVisibilityFilter,
    STATUS_OPTIONS,
  };
}
