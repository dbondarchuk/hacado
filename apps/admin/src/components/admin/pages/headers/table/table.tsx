import { getServicesContainer } from "@/app/utils";
import {
  pageHeadersSearchParams,
  pageHeadersSearchParamsCache,
} from "@hacado/api-sdk/admin/search-params/pages";
import { getI18nAsync } from "@hacado/i18n/server";
import { DataTable } from "@hacado/ui-admin/data-table";
import { CatalogAddButton } from "../../../catalog/catalog-add-button";
import { columns } from "./columns";
import { PageHeaderMobileCard } from "./page-header-mobile-card";

export const PageHeadersTable: React.FC<{
  showAdd?: boolean;
}> = async ({ showAdd = false }) => {
  const t = await getI18nAsync("admin");
  const page = pageHeadersSearchParamsCache.get("page");
  const search = pageHeadersSearchParamsCache.get("search") || undefined;
  const limit = pageHeadersSearchParamsCache.get("limit");
  const sort = pageHeadersSearchParamsCache.get("sort");

  const offset = (page - 1) * limit;

  const servicesContainer = await getServicesContainer();
  const res = await servicesContainer.pagesService.getPageHeaders({
    offset,
    limit,
    search,
    sort,
  });

  return (
    <DataTable
      columns={columns}
      data={res.items}
      totalItems={res.total}
      sortSchemaDefault={pageHeadersSearchParams.sort.defaultValue}
      MobileCard={PageHeaderMobileCard}
      emptyState={
        showAdd
          ? {
              title: t("pages.headers.empty"),
              action: (
                <CatalogAddButton
                  href="/dashboard/pages/headers/new"
                  label={t("pages.headers.addNew")}
                  standalone
                />
              ),
            }
          : undefined
      }
    />
  );
};
