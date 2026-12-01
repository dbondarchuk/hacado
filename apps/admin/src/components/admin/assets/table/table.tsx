import { getServicesContainer } from "@/app/utils";
import {
  ASSETS_TABLE_IS_PRIVATE_DEFAULT,
  assetsSearchParams,
  assetsSearchParamsCache,
} from "@hacado/api-sdk/admin/search-params/assets";
import { getI18nAsync } from "@hacado/i18n/server";
import { DataTable } from "@hacado/ui-admin/data-table";
import { CatalogAddButton } from "../../catalog/catalog-add-button";
import { AssetMobileCard } from "./asset-mobile-card";
import { columns } from "./columns";

export const AssetsTable: React.FC<{
  customerId?: string;
  showAdd?: boolean;
}> = async ({ customerId, showAdd = false }) => {
  const t = await getI18nAsync("admin");
  const page = assetsSearchParamsCache.get("page");
  const search = assetsSearchParamsCache.get("search") || undefined;
  const limit = assetsSearchParamsCache.get("limit");
  const sort = assetsSearchParamsCache.get("sort");
  const customerIds = assetsSearchParamsCache.get("customerId") || undefined;
  const isPrivate =
    assetsSearchParamsCache.get("isPrivate") ?? ASSETS_TABLE_IS_PRIVATE_DEFAULT;

  const offset = (page - 1) * limit;

  const servicesContainer = await getServicesContainer();
  const res = await servicesContainer.assetsService.getAssets({
    offset,
    limit,
    search,
    sort,
    customerId: customerId ?? customerIds,
    isPrivate,
  });

  return (
    <DataTable
      columns={columns}
      data={res.items}
      totalItems={res.total}
      sortSchemaDefault={assetsSearchParams.sort.defaultValue}
      MobileCard={AssetMobileCard}
      emptyState={
        showAdd
          ? {
              title: t("assets.empty"),
              action: (
                <CatalogAddButton
                  href="/dashboard/assets/new"
                  label={t("assets.addNew")}
                  standalone
                />
              ),
            }
          : undefined
      }
    />
  );
};
