import { getServicesContainer } from "@/app/utils";
import {
  servicesSearchParams,
  servicesSearchParamsCache,
} from "@hacado/api-sdk/admin/search-params/services";
import { getI18nAsync } from "@hacado/i18n/server";
import { DataTable } from "@hacado/ui-admin/data-table";
import { AddServiceSplitButton } from "../add-service-button";
import { columns } from "./columns";
import { ServiceMobileCard } from "./service-mobile-card";

export const ServicesTable: React.FC<{
  showAdd?: boolean;
  canAddMore?: boolean;
}> = async ({ showAdd = false, canAddMore = false }) => {
  const t = await getI18nAsync("admin");
  const page = servicesSearchParamsCache.get("page");
  const search = servicesSearchParamsCache.get("search") || undefined;
  const limit = servicesSearchParamsCache.get("limit");
  const sort = servicesSearchParamsCache.get("sort");

  const offset = (page - 1) * limit;

  const servicesContainer = await getServicesContainer();
  const res = await servicesContainer.catalogService.getServices({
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
      sortSchemaDefault={servicesSearchParams.sort.defaultValue}
      MobileCard={ServiceMobileCard}
      emptyState={
        showAdd
          ? {
              title: t("catalog.services.empty"),
              action: (
                <AddServiceSplitButton canAddMore={canAddMore} standalone />
              ),
            }
          : undefined
      }
    />
  );
};
