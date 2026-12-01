"use client";

import { appointmentsSearchParams } from "@hacado/api-sdk/admin/search-params/appointments";
import { useQueryState } from "nuqs";
import { useCallback, useMemo } from "react";

export function useAppointmentsTableFilters() {
  const [searchQuery, setSearchQuery] = useQueryState(
    "search",
    appointmentsSearchParams.search
      .withOptions({ shallow: false, throttleMs: 1000 })
      .withDefault(""),
  );

  const [statusFilter, setStatusFilter] = useQueryState(
    "status",
    appointmentsSearchParams.status
      .withOptions({ shallow: false })
      .withDefault(appointmentsSearchParams.status.defaultValue),
  );

  const [optionFilter, setOptionFilter] = useQueryState(
    "option",
    appointmentsSearchParams.option.withOptions({ shallow: false }),
  );

  const [customerFilter, setCustomerFilter] = useQueryState(
    "customer",
    appointmentsSearchParams.customer.withOptions({ shallow: false }),
  );

  const [discountFilter, setDiscountFilter] = useQueryState(
    "discount",
    appointmentsSearchParams.discount.withOptions({ shallow: false }),
  );

  const [memberFilter, setMemberFilter] = useQueryState(
    "member",
    appointmentsSearchParams.member.withOptions({ shallow: false }),
  );

  const [packageFilter, setPackageFilter] = useQueryState(
    "package",
    appointmentsSearchParams.package.withOptions({ shallow: false }),
  );

  const [customerPackageId, setCustomerPackageId] = useQueryState(
    "customerPackageId",
    appointmentsSearchParams.customerPackageId.withOptions({
      shallow: false,
    }),
  );

  const [page, setPage] = useQueryState("page", appointmentsSearchParams.page);

  const [start, setStartValue] = useQueryState(
    "start",
    appointmentsSearchParams.start.withOptions({ shallow: false }),
  );

  const [end, setEndValue] = useQueryState(
    "end",
    appointmentsSearchParams.end.withOptions({ shallow: false }),
  );

  const resetFilters = useCallback(() => {
    setSearchQuery(null);
    setStatusFilter(null);
    setStartValue(null);
    setEndValue(null);
    setOptionFilter(null);
    setCustomerFilter(null);
    setDiscountFilter(null);
    setMemberFilter(null);
    setPackageFilter(null);
    setCustomerPackageId(null);

    setPage(1);
  }, [
    setSearchQuery,
    setStatusFilter,
    setStartValue,
    setEndValue,
    setOptionFilter,
    setCustomerFilter,
    setDiscountFilter,
    setMemberFilter,
    setPackageFilter,
    setCustomerPackageId,
    setPage,
  ]);

  const isAnyFilterActive = useMemo(() => {
    return (
      !!searchQuery ||
      statusFilter !== appointmentsSearchParams.status.defaultValue ||
      !!start ||
      !!end ||
      !!optionFilter ||
      !!customerFilter ||
      !!discountFilter ||
      !!memberFilter ||
      !!packageFilter ||
      !!customerPackageId
    );
  }, [
    searchQuery,
    statusFilter,
    start,
    end,
    optionFilter,
    customerFilter,
    discountFilter,
    memberFilter,
    packageFilter,
    customerPackageId,
  ]);

  return {
    searchQuery,
    setSearchQuery,
    page,
    setPage,
    resetFilters,
    isAnyFilterActive,
    statusFilter,
    setStatusFilter,
    start,
    setStartValue,
    end,
    setEndValue,
    optionFilter,
    setOptionFilter,
    customerFilter,
    setCustomerFilter,
    discountFilter,
    setDiscountFilter,
    memberFilter,
    setMemberFilter,
    packageFilter,
    setPackageFilter,
    customerPackageId,
    setCustomerPackageId,
  };
}
