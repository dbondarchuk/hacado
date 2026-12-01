import { getServicesContainer } from "@/app/utils";
import {
  fieldsSearchParams,
  fieldsSearchParamsCache,
} from "@hacado/api-sdk/admin/search-params/fields";
import { getI18nAsync } from "@hacado/i18n/server";
import { DataTable } from "@hacado/ui-admin/data-table";
import { CatalogAddButton } from "../../catalog-add-button";
import { columns } from "./columns";
import { FieldMobileCard } from "./field-mobile-card";

export const FieldsTable: React.FC<{
  showAdd?: boolean;
}> = async ({ showAdd = false }) => {
  const t = await getI18nAsync("admin");
  const page = fieldsSearchParamsCache.get("page");
  const search = fieldsSearchParamsCache.get("search") || undefined;
  const limit = fieldsSearchParamsCache.get("limit");
  const type = fieldsSearchParamsCache.get("type");
  const sort = fieldsSearchParamsCache.get("sort");

  const offset = (page - 1) * limit;

  const servicesContainer = await getServicesContainer();
  const res = await servicesContainer.catalogService.getFields(
    {
      type,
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
      sortSchemaDefault={fieldsSearchParams.sort.defaultValue}
      MobileCard={FieldMobileCard}
      emptyState={
        showAdd
          ? {
              title: t("catalog.fields.empty"),
              action: (
                <CatalogAddButton
                  href="/dashboard/catalog/fields/new"
                  label={t("catalog.fields.addNew")}
                  standalone
                />
              ),
            }
          : undefined
      }
    />
  );
};
