import { getServicesContainer, getSession, getWebsiteUrl } from "@/app/utils";
import PageContainer from "@/components/admin/layout/page-container";
import { PageForm } from "@/components/admin/pages/form";
import { loadLayoutTemplateServices } from "@/components/admin/pages/layout-template-services";
import { loadPageSeoDemoArguments } from "@/components/admin/pages/page-seo-demo-arguments";
import { sessionCanCreateMorePages } from "@/lib/billing/subscription-plan-access";
import { getI18nAsync } from "@hacado/i18n/server";
import { getLoggerFactory } from "@hacado/logger";
import { Styling } from "@hacado/page-builder/reader";
import { PageUpdateModel } from "@hacado/types/pages";
import { Metadata } from "next";
import { notFound, redirect } from "next/navigation";

type Props = PageProps<"/dashboard/pages/new">;

export async function generateMetadata(): Promise<Metadata> {
  const t = await getI18nAsync("admin");
  return {
    title: t("pages.new"),
  };
}

export default async function NewPagesPage(props: Props) {
  const logger = getLoggerFactory("AdminPages")("new-page");
  const t = await getI18nAsync("admin");
  const { from: fromParam } = await props.searchParams;
  const from = fromParam as string;

  logger.debug(
    {
      from,
    },
    "Loading new page creation page",
  );

  const servicesContainer = await getServicesContainer();
  const session = await getSession();
  const { total: pageCount } = await servicesContainer.pagesService.getPages({
    limit: 0,
  });

  const canAddMore = session
    ? sessionCanCreateMorePages(session, pageCount)
    : false;

  if (!canAddMore) {
    redirect("/dashboard/pages");
  }

  const websiteUrl = await getWebsiteUrl();
  const layoutTemplateServices =
    await loadLayoutTemplateServices(servicesContainer);

  const seoDemoArguments = await loadPageSeoDemoArguments(servicesContainer);

  logger.debug("Loading new page creation page");

  const { styling, general, brand, social } =
    await servicesContainer.configurationService.getConfigurations(
      "styling",
      "general",
      "brand",
      "social",
    );

  const connectedApps =
    await servicesContainer.connectedAppsService.getAppsByScope(
      "ui-components",
    );

  const apps = connectedApps.map((app) => ({
    appId: app._id,
    appName: app.name,
  }));

  let initialData: PageUpdateModel | undefined = undefined;
  if (from) {
    logger.debug({ from }, "Cloning page");
    const page = await servicesContainer.pagesService.getPage(from);
    if (!page) {
      logger.warn({ from }, "Source page not found");
      return notFound();
    }

    logger.debug({ pageId: page._id }, "Source page found");

    const { _id: _, createdAt: __, updatedAt: ___, ...pageData } = page;
    initialData = pageData;
  }

  logger.debug({ apps }, "Connected apps");

  return (
    <PageContainer fill>
      <div className="flex min-h-0 flex-1 flex-col gap-4 w-full">
        <Styling styling={styling} />
        <PageForm
          key={from ? `clone-${from}` : "new"}
          config={{ general, brand, social }}
          apps={apps}
          websiteUrl={websiteUrl}
          layoutTemplateServices={layoutTemplateServices}
          seoDemoArguments={seoDemoArguments}
          initialData={initialData}
        />
      </div>
    </PageContainer>
  );
}
