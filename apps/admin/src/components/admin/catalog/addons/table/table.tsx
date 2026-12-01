import { getServicesContainer } from "@/app/utils";
import {
  addonsSearchParams,
  addonsSearchParamsCache,
} from "@hacado/api-sdk/admin/search-params/addons";
import { getI18nAsync } from "@hacado/i18n/server";
import { DataTable } from "@hacado/ui-admin/data-table";
import { CatalogAddButton } from "../../catalog-add-button";
import { AddonMobileCard } from "./addon-mobile-card";
import { columns } from "./columns";

export const AddonsTable: React.FC<{
  showAdd?: boolean;
}> = async ({ showAdd = false }) => {
  const t = await getI18nAsync("admin");
  const page = addonsSearchParamsCache.get("page");
  const search = addonsSearchParamsCache.get("search") || undefined;
  const limit = addonsSearchParamsCache.get("limit");
  const sort = addonsSearchParamsCache.get("sort");

  const offset = (page - 1) * limit;

  const servicesContainer = await getServicesContainer();
  const res = await servicesContainer.catalogService.getAddons(
    {
      offset,
      limit,
      search,
      sort,
    },
    true,
  );

  return (
    <DataTable
      columns={columns}
      data={res.items}
      totalItems={res.total}
      sortSchemaDefault={addonsSearchParams.sort.defaultValue}
      MobileCard={AddonMobileCard}
      emptyState={
        showAdd
          ? {
              title: t("catalog.addons.empty"),
              action: (
                <CatalogAddButton
                  href="/dashboard/catalog/addons/new"
                  label={t("catalog.addons.addNew")}
                  standalone
                />
              ),
            }
          : undefined
      }
    />
  );
};
