import { getServicesContainer } from "@/app/utils";
import { customTextTemplatesAllowed } from "@/lib/sms/custom-text-templates";
import {
  templateSearchParams,
  templateSearchParamsCache,
} from "@hacado/api-sdk/admin/search-params/templates";
import { getI18nAsync } from "@hacado/i18n/server";
import { DataTable } from "@hacado/ui-admin/data-table";
import { AddNewTemplateButton } from "../add-new-template-button";
import { columns } from "./columns";
import { TemplateMobileCard } from "./template-mobile-card";

export const TemplatesTable: React.FC<{
  showAdd?: boolean;
}> = async ({ showAdd = false }) => {
  const t = await getI18nAsync("admin");
  const page = templateSearchParamsCache.get("page");
  const search = templateSearchParamsCache.get("search") || undefined;
  const limit = templateSearchParamsCache.get("limit");
  const sort = templateSearchParamsCache.get("sort");
  const allowTextTemplates = await customTextTemplatesAllowed();
  const type = templateSearchParamsCache
    .get("type")
    ?.filter((channel) => allowTextTemplates || channel !== "text-message");

  const offset = (page - 1) * limit;

  const servicesContainer = await getServicesContainer();
  const res = await servicesContainer.templatesService.getTemplates({
    offset,
    limit,
    search,
    sort,
    type: type && type.length > 0 ? type : ["email"],
  });

  return (
    <DataTable
      columns={columns}
      data={res.items}
      totalItems={res.total}
      sortSchemaDefault={templateSearchParams.sort.defaultValue}
      MobileCard={TemplateMobileCard}
      emptyState={
        showAdd
          ? {
              title: t("templates.empty"),
              action: <AddNewTemplateButton />,
            }
          : undefined
      }
    />
  );
};
