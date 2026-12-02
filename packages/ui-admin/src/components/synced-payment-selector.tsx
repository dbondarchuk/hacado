"use client";

import { syncedPaymentsApi } from "@hacado/api-sdk/admin/synced-payments";
import { useI18n } from "@hacado/i18n/client";
import type { HydratedSyncedPayment } from "@hacado/types/booking";
import { cn } from "@hacado/ui/cn";
import type { IComboboxItem } from "@hacado/ui/combobox";
import { ComboboxAsync } from "@hacado/ui/combobox-async";
import { useCurrencyFormat } from "@hacado/ui/context";
import { Skeleton } from "@hacado/ui/skeleton";
import { toast } from "@hacado/ui/sonner";
import React from "react";

const REVIEW_STATUS = ["matched", "unmatched"] as const;
const PAGE_SIZE = 10;

const SyncedPaymentOption: React.FC<{
  payment: HydratedSyncedPayment;
  row?: boolean;
}> = ({ payment, row }) => {
  const t = useI18n("admin");
  const formatAmount = useCurrencyFormat();
  const who =
    payment.customer?.name ||
    payment.appointment?.customer?.name ||
    payment.appName;

  const amount = formatAmount(payment.amount);
  const status = t(`syncedPayments.status.${payment.status}`);

  if (row) {
    return (
      <span className="truncate">
        {t("syncedPayments.selector.selected", {
          who,
          amount,
          externalId: payment.externalId,
          status,
        })}
      </span>
    );
  }

  const detail = t("syncedPayments.selector.detail", {
    amount,
    externalId: payment.externalId,
    status,
  });

  return (
    <div className="flex min-w-0 flex-col gap-0.5 overflow-hidden">
      <span className="truncate">{who}</span>
      <span className="text-muted-foreground truncate text-xs italic">
        {detail}
      </span>
    </div>
  );
};

export type SyncedPaymentSelectorProps = {
  value?: string;
  disabled?: boolean;
  className?: string;
  onItemSelect: (value: string) => void;
  onValueChange?: (payment?: HydratedSyncedPayment) => void;
};

export const SyncedPaymentSelector: React.FC<SyncedPaymentSelectorProps> = ({
  value,
  disabled,
  className,
  onItemSelect,
  onValueChange,
}) => {
  const t = useI18n("admin");
  const [itemsCache, setItemsCache] = React.useState<
    Record<string, HydratedSyncedPayment>
  >({});

  const remember = React.useCallback((items: HydratedSyncedPayment[]) => {
    setItemsCache((prev) => ({
      ...prev,
      ...Object.fromEntries(items.map((item) => [item._id, item])),
    }));
  }, []);

  const getPayments = React.useCallback(
    async (page: number, search?: string) => {
      const query = search?.trim() ?? "";

      try {
        let items: HydratedSyncedPayment[];
        let total: number;

        if (query) {
          const [exact, queue] = await Promise.all([
            syncedPaymentsApi.listSyncedPayments({
              externalId: query,
              limit: 5,
            }),
            syncedPaymentsApi.listSyncedPayments({
              status: [...REVIEW_STATUS],
              limit: 50,
            }),
          ]);

          const needle = query.toLowerCase();
          const merged = new Map<string, HydratedSyncedPayment>();

          for (const item of [...exact.items, ...queue.items]) {
            const haystack = [
              item.externalId,
              item.customer?.name,
              item.appointment?.customer?.name,
              item.appName,
              String(item.amount),
            ]
              .filter(Boolean)
              .join(" ")
              .toLowerCase();

            const exactMatch = exact.items.some(
              (match) => match._id === item._id,
            );

            if (exactMatch || haystack.includes(needle)) {
              merged.set(item._id, item);
            }
          }

          items = [...merged.values()];
          total = items.length;
        } else {
          const result = await syncedPaymentsApi.listSyncedPayments({
            status: [...REVIEW_STATUS],
            limit: PAGE_SIZE,
            offset: page * PAGE_SIZE,
          });

          items = result.items;
          total = result.total;
        }

        if (value && page === 0 && !items.some((item) => item._id === value)) {
          try {
            const selected = await syncedPaymentsApi.getSyncedPayment(value);
            items = [selected, ...items];
            total += 1;
          } catch {
            // The selected id may be stale. Leave the list as loaded.
          }
        }

        remember(items);

        return {
          items: items.map(
            (payment) =>
              ({
                label: <SyncedPaymentOption payment={payment} />,
                shortLabel: <SyncedPaymentOption payment={payment} row />,
                value: payment._id,
              }) satisfies IComboboxItem,
          ),
          hasMore: query ? false : (page + 1) * PAGE_SIZE < total,
        };
      } catch {
        toast.error(t("syncedPayments.selector.requestFailed"));

        return { items: [], hasMore: false };
      }
    },
    [remember, t, value],
  );

  const onValueChangeRef = React.useRef(onValueChange);
  onValueChangeRef.current = onValueChange;

  React.useEffect(() => {
    onValueChangeRef.current?.(value ? itemsCache[value] : undefined);
  }, [value, itemsCache]);

  return (
    <ComboboxAsync
      onChange={(next) => {
        if (next) onItemSelect(next);
      }}
      disabled={disabled}
      className={cn("flex min-w-0 max-w-full font-normal text-base", className)}
      placeholder={t("syncedPayments.selector.placeholder")}
      value={value}
      fetchItems={getPayments}
      loader={
        <div className="flex w-full flex-col gap-1 pl-6">
          <Skeleton className="h-5 w-40" />
          <Skeleton className="h-4 w-56" />
        </div>
      }
    />
  );
};
