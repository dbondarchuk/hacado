"use client";

import { useI18n } from "@hacado/i18n/client";
import { WithTotal } from "@hacado/types/database";
import { DataTable, DataTableSkeleton } from "@hacado/ui-admin/data-table";
import { useDebounce } from "@hacado/ui/hooks";
import { toast } from "@hacado/ui/sonner";
import { useQueryStates } from "nuqs";
import React from "react";
import { getWaitlistEntries, getWaitlistSuggestedSlots } from "../actions";
import { WaitlistStatus } from "../models";
import {
  WaitlistAdminKeys,
  WaitlistAdminNamespace,
  waitlistAdminNamespace,
} from "../translations/types";
import { columns } from "./columns";
import { NewEntryDialog } from "./new-entry";
import { WaitlistTableRow } from "./row-offers";
import { searchParams } from "./search-params";
import {
  WaitlistMobileCard,
  WaitlistMobileCardSkeleton,
} from "./waitlist-mobile-card";

export const WaitlistTable: React.FC<{
  appId: string;
  /** When set, entries are filtered to this customer only (e.g. on customer tab). */
  customerIdLock?: string;
  showNewEntry?: boolean;
}> = ({ appId, customerIdLock, showNewEntry = true }) => {
  const t = useI18n<WaitlistAdminNamespace, WaitlistAdminKeys>(
    waitlistAdminNamespace,
  );

  const [query] = useQueryStates(searchParams);

  const delayedQuery = useDebounce(query, 100);

  const [loading, setLoading] = React.useState(true);
  const [response, setResponse] = React.useState<WithTotal<WaitlistTableRow>>({
    items: [],
    total: 0,
  });

  React.useEffect(() => {
    let active = true;

    const loadOffers = async (items: WaitlistTableRow[]) => {
      const ids = items
        .filter((entry) => entry.status === "active")
        .map((entry) => entry._id);

      if (!ids.length) return;

      let slots: Record<string, string[]> = {};
      try {
        // Keep each request within the API's batch limit, including large pages.
        const batches = await Promise.all(
          Array.from({ length: Math.ceil(ids.length / 100) }, (_, index) =>
            getWaitlistSuggestedSlots(
              appId,
              ids.slice(index * 100, (index + 1) * 100),
            ),
          ),
        );

        slots = Object.assign({}, ...batches);
      } catch (error) {
        console.error(error);
      }

      if (active) {
        setResponse((current) => ({
          ...current,
          items: current.items.map((entry) => ({
            ...entry,
            suggestedSlots: slots[entry._id] ?? [],
          })),
        }));
      }
    };

    const fn = async (query: typeof delayedQuery) => {
      setLoading(true);

      try {
        const page = query.page;
        const search = query.search || undefined;
        const limit = query.limit;
        const optionId = query.option;
        const customerId = customerIdLock ? [customerIdLock] : query.customer;
        const memberId = query.member;
        const status = query.status as (WaitlistStatus | "expired")[];
        const start = query.start;
        const end = query.end;
        const sort = query.sort;

        const offset = (page - 1) * limit;

        const range =
          start && end
            ? { start: start || undefined, end: end || undefined }
            : undefined;

        const res = await getWaitlistEntries(appId, {
          optionId: optionId || undefined,
          customerId: customerId?.length ? customerId : undefined,
          memberId: memberId?.length ? memberId : undefined,
          status,
          range,
          offset,
          limit,
          search,
          sort,
        });

        if (!active) return;

        const items = res.items?.map((item) => ({ ...item, appId })) || [];
        setResponse({
          items,
          total: res.total,
        });

        void loadOffers(items);
      } catch (e: any) {
        console.error(e);
        if (active) {
          toast.error(t("table.toast.error_loading_waitlist_entries"));
        }
      } finally {
        if (active) setLoading(false);
      }
    };

    void fn(delayedQuery);
    return () => {
      active = false;
    };
  }, [delayedQuery, customerIdLock, appId]);

  return loading ? (
    <DataTableSkeleton
      rowCount={10}
      columnCount={columns.length}
      MobileRow={WaitlistMobileCardSkeleton}
    />
  ) : (
    <DataTable
      columns={columns}
      data={response.items}
      totalItems={response.total}
      sortSchemaDefault={searchParams.sort.defaultValue}
      MobileCard={WaitlistMobileCard}
      emptyState={
        showNewEntry
          ? {
              title: t("tab.noWaitlistEntries"),
              action: (
                <NewEntryDialog
                  appId={appId}
                  customerIdLock={customerIdLock}
                  standalone
                />
              ),
            }
          : undefined
      }
    />
  );
};
