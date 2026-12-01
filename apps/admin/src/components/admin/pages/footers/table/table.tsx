import { getServicesContainer } from "@/app/utils";
import {
  pageFootersSearchParams,
  pageFootersSearchParamsCache,
} from "@hacado/api-sdk/admin/search-params/pages";
import { getI18nAsync } from "@hacado/i18n/server";
import { DataTable } from "@hacado/ui-admin/data-table";
import { CatalogAddButton } from "../../../catalog/catalog-add-button";
import { columns } from "./columns";
import { PageFooterMobileCard } from "./page-footer-mobile-card";

export const PageFootersTable: React.FC<{
  showAdd?: boolean;
}> = async ({ showAdd = false }) => {
  const t = await getI18nAsync("admin");
  const page = pageFootersSearchParamsCache.get("page");
  const search = pageFootersSearchParamsCache.get("search") || undefined;
  const limit = pageFootersSearchParamsCache.get("limit");
  const sort = pageFootersSearchParamsCache.get("sort");

  const offset = (page - 1) * limit;

  const servicesContainer = await getServicesContainer();
  const res = await servicesContainer.pagesService.getPageFooters({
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
      sortSchemaDefault={pageFootersSearchParams.sort.defaultValue}
      MobileCard={PageFooterMobileCard}
      emptyState={
        showAdd
          ? {
              title: t("pages.footers.empty"),
              action: (
                <CatalogAddButton
                  href="/dashboard/pages/footers/new"
                  label={t("pages.footers.addNew")}
                  standalone
                />
              ),
            }
          : undefined
      }
    />
  );
};
