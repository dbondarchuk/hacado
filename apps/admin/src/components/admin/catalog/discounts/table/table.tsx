import { getServicesContainer } from "@/app/utils";
import {
  discountsSearchParams,
  discountsSearchParamsCache,
} from "@hacado/api-sdk/admin/search-params/discounts";
import { getI18nAsync } from "@hacado/i18n/server";
import { DataTable } from "@hacado/ui-admin/data-table";
import { CatalogAddButton } from "../../catalog-add-button";
import { columns } from "./columns";
import { DiscountMobileCard } from "./discount-mobile-card";

export const DiscountsTable: React.FC<{
  showAdd?: boolean;
}> = async ({ showAdd = false }) => {
  const t = await getI18nAsync("admin");
  const page = discountsSearchParamsCache.get("page");
  const search = discountsSearchParamsCache.get("search") || undefined;
  const start = discountsSearchParamsCache.get("start") || undefined;
  const end = discountsSearchParamsCache.get("end") || undefined;
  const limit = discountsSearchParamsCache.get("limit");
  const type = discountsSearchParamsCache.get("type");
  const enabled = discountsSearchParamsCache.get("enabled");
  const sort = discountsSearchParamsCache.get("sort");

  const offset = (page - 1) * limit;

  const servicesContainer = await getServicesContainer();
  const res = await servicesContainer.catalogService.getDiscounts({
    type,
    enabled,
    range: { start, end },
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
      sortSchemaDefault={discountsSearchParams.sort.defaultValue}
      MobileCard={DiscountMobileCard}
      emptyState={
        showAdd
          ? {
              title: t("catalog.discounts.empty"),
              action: (
                <CatalogAddButton
                  href="/dashboard/catalog/discounts/new"
                  label={t("catalog.discounts.addNew")}
                  standalone
                />
              ),
            }
          : undefined
      }
    />
  );
};
