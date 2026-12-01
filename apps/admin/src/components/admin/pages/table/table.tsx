import { getServicesContainer } from "@/app/utils";
import {
  pagesSearchParams,
  pagesSearchParamsCache,
} from "@hacado/api-sdk/admin/search-params/pages";
import { getI18nAsync } from "@hacado/i18n/server";
import { DataTable } from "@hacado/ui-admin/data-table";
import { isSmsLinkShorteningEnabled } from "@hacado/utils/short-links";
import { AddPageButton } from "../add-page-button";
import { columns } from "./columns";
import { LinkShorteningEnabledProvider } from "./link-shortening-enabled-context";
import { PageMobileCard } from "./page-mobile-card";

export const PagesTable: React.FC<{
  showAdd?: boolean;
  canAddMore?: boolean;
}> = async ({ showAdd = false, canAddMore = false }) => {
  const t = await getI18nAsync("admin");
  const page = pagesSearchParamsCache.get("page");
  const search = pagesSearchParamsCache.get("search") || undefined;
  const limit = pagesSearchParamsCache.get("limit");
  const published = pagesSearchParamsCache.get("published");
  const sort = pagesSearchParamsCache.get("sort");

  const offset = (page - 1) * limit;

  const servicesContainer = await getServicesContainer();
  const res = await servicesContainer.pagesService.getPages({
    publishStatus: published,
    offset,
    limit,
    search,
    sort,
  });

  return (
    <LinkShorteningEnabledProvider enabled={isSmsLinkShorteningEnabled()}>
      <DataTable
        columns={columns}
        data={res.items}
        totalItems={res.total}
        sortSchemaDefault={pagesSearchParams.sort.defaultValue}
        MobileCard={PageMobileCard}
        emptyState={
          showAdd
            ? {
                title: t("pages.empty"),
                action: <AddPageButton canAddMore={canAddMore} />,
              }
            : undefined
        }
      />
    </LinkShorteningEnabledProvider>
  );
};
