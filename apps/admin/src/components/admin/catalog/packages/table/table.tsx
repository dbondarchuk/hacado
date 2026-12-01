import { getServicesContainer } from "@/app/utils";
import {
  packagesSearchParams,
  packagesSearchParamsCache,
} from "@hacado/api-sdk/admin/search-params/packages";
import { getI18nAsync } from "@hacado/i18n/server";
import { DataTable } from "@hacado/ui-admin/data-table";
import { CatalogAddButton } from "../../catalog-add-button";
import { columns } from "./columns";
import { PackageMobileCard } from "./package-mobile-card";

export const PackagesTable: React.FC<{
  showAdd?: boolean;
}> = async ({ showAdd = false }) => {
  const t = await getI18nAsync("admin");
  const page = packagesSearchParamsCache.get("page");
  const search = packagesSearchParamsCache.get("search") || undefined;
  const limit = packagesSearchParamsCache.get("limit");
  const status = packagesSearchParamsCache.get("status");
  const sort = packagesSearchParamsCache.get("sort");
  const offset = (page - 1) * limit;

  const servicesContainer = await getServicesContainer();
  const res = await servicesContainer.packagesService.getPackages({
    status,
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
      sortSchemaDefault={packagesSearchParams.sort.defaultValue}
      MobileCard={PackageMobileCard}
      emptyState={
        showAdd
          ? {
              title: t("catalog.packages.empty"),
              action: (
                <CatalogAddButton
                  href="/dashboard/catalog/packages/new"
                  label={t("catalog.packages.addNew")}
                  standalone
                />
              ),
            }
          : undefined
      }
    />
  );
};
