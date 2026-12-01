import { CommunicationLogMobileCardSkeleton } from "@/components/admin/communication-logs/table/communication-log-mobile-card";
import { CommunicationLogsTable } from "@/components/admin/communication-logs/table/table";
import { CommunicationLogsTableAction } from "@/components/admin/communication-logs/table/table-action";
import PageContainer from "@/components/admin/layout/page-container";
import {
  communicationLogsSearchParamsCache,
  serializeCommunicationLogsSearchParams,
} from "@hacado/api-sdk/admin/search-params/communication-logs";
import { getI18nAsync } from "@hacado/i18n/server";
import { getLoggerFactory } from "@hacado/logger";
import { DataTableSkeleton } from "@hacado/ui-admin/data-table";
import { Breadcrumbs } from "@hacado/ui/breadcrumbs";
import { Metadata } from "next";
import { Suspense } from "react";

type Params = PageProps<"/dashboard/communication-logs">;

export async function generateMetadata(): Promise<Metadata> {
  const t = await getI18nAsync("admin");
  return {
    title: t("navigation.communicationLogs"),
  };
}

export default async function CommunicationLogsPage(props: Params) {
  const logger = getLoggerFactory("AdminPages")("communication-logs");
  const t = await getI18nAsync("admin");

  logger.debug("Loading communication-logs page");
  const searchParams = await props.searchParams;
  const parsed = communicationLogsSearchParamsCache.parse(searchParams);
  const key = serializeCommunicationLogsSearchParams({ ...parsed });

  const breadcrumbItems = [
    { title: t("assets.dashboard"), link: "/dashboard" },
    {
      title: t("navigation.communicationLogs"),
      link: "/dashboard/communication-logs",
    },
  ];

  return (
    <PageContainer scrollable={false}>
      <div className="flex min-h-0 w-full flex-1 flex-col gap-4">
        <Breadcrumbs items={breadcrumbItems} />
        <CommunicationLogsTableAction
          allowClearAll
          showCustomerFilter
          showParticipantTypeFilter
        />
        <Suspense
          key={key}
          fallback={
            <DataTableSkeleton
              columnCount={15}
              rowCount={10}
              MobileRow={CommunicationLogMobileCardSkeleton}
            />
          }
        >
          <CommunicationLogsTable />
        </Suspense>
      </div>
    </PageContainer>
  );
}
