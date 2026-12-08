"use client";

import { useI18n } from "@hacado/i18n/client";
import { WithTotal } from "@hacado/types/database";
import { DataTable, DataTableSkeleton } from "@hacado/ui-admin/data-table";
import { useDebounce } from "@hacado/ui/hooks";
import { Link } from "@hacado/ui/link";
import { toast } from "@hacado/ui/sonner";
import { Plus } from "lucide-react";
import { useQueryStates } from "nuqs";
import React from "react";
import { getDesigns } from "../../actions";
import { DesignListModel } from "../../models";
import {
  GiftCardStudioAdminKeys,
  GiftCardStudioAdminNamespace,
  giftCardStudioAdminNamespace,
} from "../../translations/types";
import { columns } from "./columns";
import {
  DesignMobileCard,
  DesignMobileCardSkeleton,
} from "./design-mobile-card";
import { searchParams } from "./search-params";

export const DesignsTable: React.FC<{ appId: string }> = ({ appId }) => {
  const [query] = useQueryStates(searchParams);
  const t = useI18n("admin");
  const tApp = useI18n<GiftCardStudioAdminNamespace, GiftCardStudioAdminKeys>(
    giftCardStudioAdminNamespace,
  );

  const delayedQuery = useDebounce(query, 100);

  const [loading, setLoading] = React.useState(true);
  const [response, setResponse] = React.useState<WithTotal<DesignListModel>>({
    items: [],
    total: 0,
  });

  const fn = async (q: typeof delayedQuery) => {
    setLoading(true);
    try {
      const page = q.page;
      const limit = q.limit;
      const offset = (page - 1) * limit;
      const res = await getDesigns(appId, {
        offset,
        limit,
        search: q.search || undefined,
        sort: q.sort,
        isArchived: q.isArchived,
      });

      setResponse({
        items: (res.items ?? []).map((item) => ({ ...item, appId })),
        total: res.total ?? 0,
      });
    } catch (e: unknown) {
      console.error(e);
      toast.error(t("common.toasts.error"));
    } finally {
      setLoading(false);
    }
  };

  React.useEffect(() => {
    fn(delayedQuery);
  }, [delayedQuery]);

  return loading ? (
    <DataTableSkeleton
      rowCount={10}
      columnCount={columns.length}
      MobileRow={DesignMobileCardSkeleton}
    />
  ) : (
    <DataTable
      columns={columns}
      data={response.items}
      totalItems={response.total}
      sortSchemaDefault={searchParams.sort.defaultValue}
      MobileCard={DesignMobileCard}
      emptyState={{
        title: tApp("designs.empty"),
        action: (
          <Link
            button
            href="/dashboard/gift-card-studio/new"
            size="md"
            variant="default"
            aria-label={tApp("designs.table.actions.create")}
          >
            <Plus className="h-4 w-4" />
            {tApp("designs.table.actions.create")}
          </Link>
        ),
      }}
    />
  );
};
