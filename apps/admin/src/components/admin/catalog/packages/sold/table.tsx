import { getServicesContainer } from "@/app/utils";
import {
  soldPackagesSearchParams,
  soldPackagesSearchParamsCache,
} from "@hacado/api-sdk/admin/search-params/sold-packages";
import { getI18nAsync } from "@hacado/i18n/server";
import { DataTable } from "@hacado/ui-admin/data-table";
import { soldPackageColumns } from "./columns";
import { SellPackageButton } from "./sell-button";
import { SoldPackageMobileCard } from "./sold-package-mobile-card";

export const SoldPackagesTable: React.FC<{
  showSell?: boolean;
}> = async ({ showSell = false }) => {
  const t = await getI18nAsync("admin");
  const page = soldPackagesSearchParamsCache.get("page");
  const search = soldPackagesSearchParamsCache.get("search") || undefined;
  const limit = soldPackagesSearchParamsCache.get("limit");
  const status = soldPackagesSearchParamsCache.get("status");
  const sort = soldPackagesSearchParamsCache.get("sort");
  const customerId =
    soldPackagesSearchParamsCache.get("customerId") || undefined;

  const packageId = soldPackagesSearchParamsCache.get("packageId") || undefined;
  const offset = (page - 1) * limit;

  const servicesContainer = await getServicesContainer();
  const res = await servicesContainer.packagesService.getCustomerPackages({
    status: status ?? undefined,
    offset,
    limit,
    search,
    sort,
    customerId,
    packageId,
  });

  return (
    <DataTable
      columns={soldPackageColumns}
      data={res.items}
      totalItems={res.total}
      sortSchemaDefault={soldPackagesSearchParams.sort.defaultValue}
      MobileCard={SoldPackageMobileCard}
      emptyState={
        showSell
          ? {
              title: t("catalog.packages.sold.empty"),
              action: <SellPackageButton standalone />,
            }
          : undefined
      }
    />
  );
};
