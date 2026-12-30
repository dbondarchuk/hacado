import { AvoInsights } from "@/components/admin/dashboard/avo-insights/insights";
import { AvoInsightsUnreadBadge } from "@/components/admin/dashboard/avo-insights/unread-badge";
import { EventsCalendar } from "@/components/admin/dashboard/calendar/events-calendar";
import { DashboardGreeting } from "@/components/admin/dashboard/greeting/greeting";
import { DashboardKpiStrip } from "@/components/admin/dashboard/kpi/kpi-strip";
import { getDashboardStats } from "@/components/admin/dashboard/kpi/stats";
import { DashboardMemberFilter } from "@/components/admin/dashboard/member-filter/member-filter";
import { NeedsAttentionSection } from "@/components/admin/dashboard/needs-attention/section";
import { DashboardNotificationsBadge } from "@/components/admin/dashboard/notifications/notifications-toast-stream";
import { PendingAppointmentsTab } from "@/components/admin/dashboard/pending-appointments/pending-appointments-tab";
import { DashboardQuickLinks } from "@/components/admin/dashboard/quick-links/quick-links";
import {
  DashboardKpiSkeleton,
  NeedsAttentionSkeleton,
  QuickLinksSkeleton,
  UpcomingAppointmentsSkeleton,
  WeekSnapshotSkeleton,
} from "@/components/admin/dashboard/skeletons/overview-skeletons";
import { UpcomingAppointments } from "@/components/admin/dashboard/upcoming-appointments/upcoming-appointments";
import { WeekSnapshot } from "@/components/admin/dashboard/week-snapshot/week-snapshot";
import PageContainer from "@/components/admin/layout/page-container";
import { avoInsightsUiEnabled } from "@/lib/avo/insight-access";
import { sessionCanUseFeature } from "@/lib/billing/subscription-plan-access";
import { DashboardTabInjectorApps } from "@hacado/app-store/injectors/dashboard-tab";
import { getI18nAsync } from "@hacado/i18n/server";
import { getLoggerFactory } from "@hacado/logger";
import { Breadcrumbs } from "@hacado/ui/breadcrumbs";
import { Skeleton } from "@hacado/ui/skeleton";
import {
  ResponsiveTabsList,
  TabsContent,
  TabsTrigger,
  TabsViaUrl,
} from "@hacado/ui/tabs";
import {
  canSeeAllCalendarMembers,
  canUpdateAppointments,
  canViewFinancials,
  resolveCalendarMemberId,
} from "@hacado/utils/permissions";
import { Sparkles } from "lucide-react";
import { Metadata } from "next";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { getOrganizationId, getServicesContainer, getSession } from "../utils";

type Params = {
  searchParams: Promise<{
    activeTab?: string;
    key?: string;
    member?: string;
    date?: string;
  }>;
};

const defaultTab = "overview";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getI18nAsync("admin");
  return {
    title: t("navigation.dashboard"),
  };
}

async function DashboardKpiSection({ memberId }: { memberId?: string }) {
  const [organizationId, session] = await Promise.all([
    getOrganizationId(),
    getSession(),
  ]);

  const stats = await getDashboardStats(organizationId, memberId);
  const showFinancials =
    sessionCanUseFeature(session, "financials") &&
    canViewFinancials(session?.user);

  return <DashboardKpiStrip stats={stats} showFinancials={showFinancials} />;
}

export default async function Page(params: Params) {
  const servicesContainer = await getServicesContainer();

  const logger = getLoggerFactory("AdminPages")("dashboard");
  const searchParams = await params.searchParams;
  const { activeTab = defaultTab, key, member, date } = searchParams;
  const tAdmin = await getI18nAsync("admin");
  const t = await getI18nAsync();
  const session = await getSession();
  const organizationId = await getOrganizationId();
  const showInsights = await avoInsightsUiEnabled(
    session?.user,
    organizationId,
    servicesContainer,
  );

  if (activeTab === "avo-insights" && !showInsights) redirect("/dashboard");
  const showFinancialKpis =
    sessionCanUseFeature(session, "financials") &&
    canViewFinancials(session?.user);

  const canFilterMembers = canSeeAllCalendarMembers(session?.user);
  const showMemberFilter =
    canFilterMembers &&
    (await servicesContainer.teamService.getActiveMemberCount()) > 1;

  const showPendingAppointmentsTab = canUpdateAppointments(session?.user);
  const memberId = resolveCalendarMemberId(
    session?.user,
    showMemberFilter ? member : undefined,
  );

  const memberScopeKey = memberId ?? "all";
  const memberQuery = showMemberFilter ? member : undefined;
  const breadcrumbItems = [
    { title: tAdmin("navigation.dashboard"), link: "/dashboard" },
  ];

  if (activeTab === "appointments" && !showPendingAppointmentsTab) {
    redirect("/dashboard");
  }

  logger.debug(
    {
      activeTab,
      key,
      memberId,
    },
    "Loading dashboard page",
  );

  const dashboardTabApps =
    await servicesContainer.connectedAppsService.getAppsByScope(
      "dashboard-tab",
    );

  const dashboardTabAppsMap = dashboardTabApps
    .flatMap(
      (app) =>
        DashboardTabInjectorApps[app.name]?.items?.map((item) => ({
          ...item,
          appId: app._id,
          props: servicesContainer.connectedAppsService.getAppServiceProps(
            app._id,
          ),
          label: t(item.label),
          subtitle: t(item.subtitleKey),
        })) || [],
    )
    .sort((a, b) => b.order - a.order);

  const activeAppTab = dashboardTabAppsMap.find(
    (item) => item.href === activeTab,
  );

  const greetingSubtitle =
    activeTab === "appointments"
      ? tAdmin("dashboard.greeting.subtitlePending")
      : activeTab === "calendar"
        ? tAdmin("dashboard.greeting.subtitleCalendar")
        : activeAppTab
          ? activeAppTab.subtitle
          : tAdmin("dashboard.greeting.subtitleOverview");

  return (
    <PageContainer scrollable>
      <Breadcrumbs items={breadcrumbItems} />
      <div className="flex min-w-0 flex-1 flex-col space-y-6 pb-8">
        <DashboardGreeting subtitle={greetingSubtitle} />
        <Suspense>
          <TabsViaUrl defaultValue={defaultTab} className="min-w-0 space-y-5">
            <ResponsiveTabsList
              variant="line"
              className="min-w-0 w-full gap-2 border-b-0 sm:gap-5 [&_[data-slot=tabs-trigger]]:flex-1"
            >
              <TabsTrigger value="overview">
                {tAdmin("dashboard.tabs.overview")}
              </TabsTrigger>
              {showInsights && (
                <TabsTrigger value="avo-insights">
                  <Sparkles className="size-4 text-primary mr-1" />
                  {tAdmin("avoInsights.title")}
                  <Suspense>
                    <AvoInsightsUnreadBadge />
                  </Suspense>
                </TabsTrigger>
              )}
              <TabsTrigger value="calendar">
                {tAdmin("dashboard.tabs.calendar")}
              </TabsTrigger>
              {showPendingAppointmentsTab ? (
                <TabsTrigger value="appointments">
                  {tAdmin("dashboard.tabs.pendingAppointments")}{" "}
                  <DashboardNotificationsBadge
                    notificationsCountKey="pending_appointments"
                    className="ml-1 scale-75 -translate-y-1"
                  />
                </TabsTrigger>
              ) : null}
              {dashboardTabAppsMap.map((item) => (
                <TabsTrigger value={item.href} key={item.href}>
                  {item.label}{" "}
                  {item.notificationsCountKey ? (
                    <DashboardNotificationsBadge
                      notificationsCountKey={item.notificationsCountKey}
                      className="ml-1 scale-75 -translate-y-1"
                    />
                  ) : null}
                </TabsTrigger>
              ))}
            </ResponsiveTabsList>
            {activeTab === "overview" && (
              <TabsContent
                value="overview"
                className="space-y-5 @container [contain:layout]"
              >
                <div className="flex items-center gap-4 min-w-0">
                  <div className="min-w-0 flex-1">
                    <Suspense fallback={<QuickLinksSkeleton />}>
                      <DashboardQuickLinks />
                    </Suspense>
                  </div>
                  {showMemberFilter ? (
                    <div className="shrink-0">
                      <DashboardMemberFilter />
                    </div>
                  ) : null}
                </div>
                <Suspense
                  key={`kpi-${memberScopeKey}`}
                  fallback={
                    <DashboardKpiSkeleton count={showFinancialKpis ? 4 : 2} />
                  }
                >
                  <DashboardKpiSection memberId={memberId} />
                </Suspense>
                <div className="grid grid-cols-1 gap-6 @6xl:grid-cols-2">
                  <Suspense
                    key={`upcoming-${memberScopeKey}-${key ?? ""}`}
                    fallback={<UpcomingAppointmentsSkeleton />}
                  >
                    <UpcomingAppointments
                      memberId={memberId}
                      member={memberQuery}
                    />
                  </Suspense>
                  <Suspense
                    key={`week-${memberScopeKey}`}
                    fallback={
                      <WeekSnapshotSkeleton
                        showCustomerChart={showFinancialKpis}
                      />
                    }
                  >
                    <WeekSnapshot
                      memberId={memberId}
                      member={memberQuery}
                      showCustomerChart={showFinancialKpis}
                    />
                  </Suspense>
                </div>
                {showInsights && <AvoInsights compact memberId={memberId} />}
                <Suspense fallback={<NeedsAttentionSkeleton />}>
                  <NeedsAttentionSection />
                </Suspense>
              </TabsContent>
            )}
            {activeTab === "avo-insights" && showInsights && (
              <TabsContent
                value="avo-insights"
                className="space-y-5 @container"
              >
                {showMemberFilter ? <DashboardMemberFilter /> : null}
                <AvoInsights memberId={memberId} />
              </TabsContent>
            )}
            {activeTab === "calendar" && (
              <TabsContent
                value="calendar"
                className="space-y-5 @container [contain:layout]"
              >
                {showInsights && (
                  <AvoInsights
                    compact
                    memberId={memberId}
                    category="scheduling"
                  />
                )}
                <EventsCalendar
                  memberId={memberId}
                  initialDate={date}
                  controlsAfterViewSwitch={
                    showMemberFilter ? <DashboardMemberFilter /> : undefined
                  }
                />
              </TabsContent>
            )}
            {activeTab === "appointments" && showPendingAppointmentsTab && (
              <TabsContent value="appointments" className="space-y-4 flex-1">
                <Suspense
                  key={key}
                  fallback={
                    <div className="overflow-hidden rounded-2xl border border-border/70 bg-card">
                      {Array.from({ length: 2 }).map((_, index) => (
                        <div
                          key={index}
                          className={`flex flex-col gap-4 px-5 py-5${index > 0 ? " border-t border-border/70" : ""}`}
                        >
                          <div className="flex items-start gap-3">
                            <Skeleton className="size-10 shrink-0 rounded-full" />
                            <div className="min-w-0 flex-1 space-y-2">
                              <Skeleton className="h-4 w-40 max-w-full" />
                              <Skeleton className="h-3 w-52 max-w-full" />
                            </div>
                            <Skeleton className="h-6 w-16 rounded-full" />
                          </div>
                          <div className="grid grid-cols-2 gap-4">
                            <div className="space-y-2">
                              <Skeleton className="h-3 w-12" />
                              <Skeleton className="h-4 w-28" />
                              <Skeleton className="h-3 w-10" />
                            </div>
                            <div className="space-y-2">
                              <Skeleton className="h-3 w-12" />
                              <Skeleton className="h-4 w-24" />
                              <Skeleton className="h-3 w-16" />
                            </div>
                          </div>
                          <div className="flex flex-wrap gap-2">
                            <Skeleton className="h-8 w-24 rounded-full" />
                            <Skeleton className="h-8 w-24 rounded-full" />
                          </div>
                        </div>
                      ))}
                    </div>
                  }
                >
                  <PendingAppointmentsTab />
                </Suspense>
              </TabsContent>
            )}
            {dashboardTabAppsMap
              .filter((item) => item.href === activeTab)
              .map((item) => (
                <TabsContent
                  value={item.href}
                  className="space-y-4 flex-1"
                  key={item.href}
                >
                  <Suspense
                    key={key}
                    fallback={
                      item.skeleton?.() ?? <Skeleton className="w-full h-72" />
                    }
                  >
                    <item.view
                      appId={item.appId}
                      props={item.props}
                      searchParams={searchParams}
                    />
                  </Suspense>
                </TabsContent>
              ))}
          </TabsViaUrl>
        </Suspense>
      </div>
    </PageContainer>
  );
}
