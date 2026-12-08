"use client";

import { useI18n } from "@hacado/i18n/client";
import { WithTotal } from "@hacado/types/database";
import { DataTable, DataTableSkeleton } from "@hacado/ui-admin/data-table";
import { useReload } from "@hacado/ui-admin/hooks";
import { Button } from "@hacado/ui/button";
import { useDebounce } from "@hacado/ui/hooks";
import { toast } from "@hacado/ui/sonner";
import { ShoppingCart } from "lucide-react";
import { useQueryStates } from "nuqs";
import React from "react";
import { getPurchasedGiftCards } from "../../actions";
import { PurchasedGiftCardListModel } from "../../models";
import {
  GiftCardStudioAdminKeys,
  GiftCardStudioAdminNamespace,
  giftCardStudioAdminNamespace,
} from "../../translations/types";
import { columns } from "./columns";
import {
  PurchaseMobileCard,
  PurchaseMobileCardSkeleton,
} from "./purchase-mobile-card";
import { searchParams } from "./search-params";

export const PurchasesTable: React.FC<{
  appId: string;
  onOpenManualPurchase?: () => void;
}> = ({ appId, onOpenManualPurchase }) => {
  const [query] = useQueryStates(searchParams);
  const t = useI18n("admin");
  const tApp = useI18n<GiftCardStudioAdminNamespace, GiftCardStudioAdminKeys>(
    giftCardStudioAdminNamespace,
  );

  const delayedQuery = useDebounce(query, 100);
  const { refreshKey } = useReload();

  const [loading, setLoading] = React.useState(true);
  const [response, setResponse] = React.useState<
    WithTotal<PurchasedGiftCardListModel>
  >({ items: [], total: 0 });

  const fetch = async (
    q: typeof delayedQuery,
    options?: {
      silent?: boolean;
    },
  ) => {
    if (!options?.silent) {
      setLoading(true);
    }

    try {
      const page = q.page;
      const limit = q.limit;
      const offset = (page - 1) * limit;
      const res = await getPurchasedGiftCards(appId, {
        offset,
        limit,
        sort: q.sort,
        search: q.search?.trim() || undefined,
        designId: q.designId?.length ? q.designId : undefined,
        customerId: q.customerId?.length ? q.customerId : undefined,
      });

      setResponse({
        items: (res.items ?? []).map((item) => ({ ...item, appId })),
        total: res.total ?? 0,
      });
    } catch (e: unknown) {
      console.error(e);
      toast.error(t("common.toasts.error"));
    } finally {
      if (!options?.silent) {
        setLoading(false);
      }
    }
  };

  React.useEffect(() => {
    fetch(delayedQuery);
  }, [delayedQuery, refreshKey]);

  const hasPending = React.useMemo(
    () =>
      response.items?.some(
        (item) =>
          item.cardGenerationStatus === "pending" ||
          item.invoiceGenerationStatus === "pending",
      ),
    [response.items],
  );

  React.useEffect(() => {
    if (!hasPending) {
      return;
    }

    const intervalId = setInterval(() => {
      void fetch(delayedQuery, { silent: true });
    }, 5000);

    return () => clearInterval(intervalId);
  }, [hasPending, delayedQuery]);

  return (
    <>
      {loading ? (
        <DataTableSkeleton
          rowCount={10}
          columnCount={columns.length}
          MobileRow={PurchaseMobileCardSkeleton}
        />
      ) : (
        <DataTable
          columns={columns}
          data={response.items}
          totalItems={response.total}
          sortSchemaDefault={searchParams.sort.defaultValue}
          MobileCard={PurchaseMobileCard}
          emptyState={{
            title: tApp("purchases.empty"),
            action: onOpenManualPurchase ? (
              <Button
                onClick={onOpenManualPurchase}
                size="md"
                variant="default"
                aria-label={tApp("purchases.table.actions.create")}
              >
                <ShoppingCart className="h-4 w-4" />
                {tApp("purchases.table.actions.create")}
              </Button>
            ) : undefined,
          }}
        />
      )}
    </>
  );
};
