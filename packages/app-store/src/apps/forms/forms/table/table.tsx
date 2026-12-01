"use client";

import { useQueryStates } from "nuqs";
import React from "react";
import { searchParams } from "./search-params";

import { useI18n } from "@hacado/i18n/client";
import { WithTotal } from "@hacado/types/database";
import { DataTable, DataTableSkeleton } from "@hacado/ui-admin/data-table";
import { useDebounce } from "@hacado/ui/hooks";
import { Link } from "@hacado/ui/link";
import { toast } from "@hacado/ui/sonner";
import { Plus } from "lucide-react";
import { getForms } from "../../actions";
import { FormListModel } from "../../models";
import {
  FormsAdminKeys,
  FormsAdminNamespace,
  formsAdminNamespace,
} from "../../translations/types";
import { columns } from "./columns";
import { FormMobileCard, FormMobileCardSkeleton } from "./form-mobile-card";

export const FormsTable: React.FC<{
  appId: string;
  showAdd?: boolean;
}> = ({ appId, showAdd = true }) => {
  const [query] = useQueryStates(searchParams);

  const t = useI18n("admin");
  const tForms = useI18n<FormsAdminNamespace, FormsAdminKeys>(
    formsAdminNamespace,
  );

  const delayedQuery = useDebounce(query, 100);

  const [loading, setLoading] = React.useState(true);
  const [response, setResponse] = React.useState<WithTotal<FormListModel>>({
    items: [],
    total: 0,
  });

  const fn = async (query: typeof delayedQuery) => {
    setLoading(true);

    try {
      const page = query.page;
      const search = query.search || undefined;
      const limit = query.limit;
      const sort = query.sort;

      const offset = (page - 1) * limit;

      const res = await getForms(appId, {
        offset,
        limit,
        search,
        sort,
        isArchived: query.isArchived,
      });

      setResponse({
        items: res.items?.map((item) => ({ ...item, appId })) || [],
        total: res.total,
      });
    } catch (e: any) {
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
      MobileRow={FormMobileCardSkeleton}
    />
  ) : (
    <DataTable
      columns={columns}
      data={response.items}
      totalItems={response.total}
      sortSchemaDefault={searchParams.sort.defaultValue}
      MobileCard={FormMobileCard}
      emptyState={
        showAdd
          ? {
              title: tForms("forms.empty"),
              action: (
                <Link
                  button
                  href="/dashboard/forms/new"
                  size="md"
                  variant="default"
                  aria-label={tForms("forms.table.actions.create")}
                >
                  <Plus className="h-4 w-4" />
                  {tForms("forms.table.actions.create")}
                </Link>
              ),
            }
          : undefined
      }
    />
  );
};
