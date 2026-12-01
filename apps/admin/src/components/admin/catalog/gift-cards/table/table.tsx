import { getServicesContainer } from "@/app/utils";
import {
  giftCardsSearchParams,
  giftCardsSearchParamsCache,
} from "@hacado/api-sdk/admin/search-params/gift-cards";
import { getI18nAsync } from "@hacado/i18n/server";
import { DataTable } from "@hacado/ui-admin/data-table";
import { CatalogAddButton } from "../../catalog-add-button";
import { columns } from "./columns";
import { GiftCardMobileCard } from "./gift-card-mobile-card";

export const GiftCardsTable: React.FC<{
  showAdd?: boolean;
}> = async ({ showAdd = false }) => {
  const t = await getI18nAsync("admin");
  const page = giftCardsSearchParamsCache.get("page");
  const search = giftCardsSearchParamsCache.get("search") || undefined;
  const start = giftCardsSearchParamsCache.get("expiresAtStart") || undefined;
  const end = giftCardsSearchParamsCache.get("expiresAtEnd") || undefined;
  const limit = giftCardsSearchParamsCache.get("limit");
  const status = giftCardsSearchParamsCache.get("status");
  const customerId = giftCardsSearchParamsCache.get("customerId");
  const sort = giftCardsSearchParamsCache.get("sort");

  const offset = (page - 1) * limit;

  const servicesContainer = await getServicesContainer();
  const res = await servicesContainer.giftCardsService.getGiftCards({
    status,
    customerId: customerId ?? undefined,
    expiresAt: start && end ? { start, end } : undefined,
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
      sortSchemaDefault={giftCardsSearchParams.sort.defaultValue}
      MobileCard={GiftCardMobileCard}
      emptyState={
        showAdd
          ? {
              title: t("catalog.giftCards.empty"),
              action: (
                <CatalogAddButton
                  href="/dashboard/catalog/gift-cards/new"
                  label={t("catalog.giftCards.addNew")}
                  standalone
                />
              ),
            }
          : undefined
      }
    />
  );
};
