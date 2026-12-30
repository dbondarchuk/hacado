import { getSession } from "@/app/utils";
import PageContainer from "@/components/admin/layout/page-container";
import { getInsightAccess } from "@/lib/avo/insight-access";
import { getI18nAsync } from "@hacado/i18n/server";
import { regionalOccasionOptions } from "@hacado/services/avo-insights";
import { PageHeader } from "@hacado/ui-admin/page-header";
import { Breadcrumbs } from "@hacado/ui/breadcrumbs";
import { canUseAvoInsights } from "@hacado/utils/permissions";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { AvoInsightsSettingsForm } from "./form";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getI18nAsync("admin");
  return { title: t("avoInsights.title") };
}

export default async function Page() {
  const session = await getSession();
  if (!canUseAvoInsights(session?.user)) redirect("/dashboard");
  const { service, services } = await getInsightAccess();
  const t = await getI18nAsync("admin");
  const [settings, general, detectors] = await Promise.all([
    service.settings(),
    services.configurationService.getConfiguration("general"),
    service.detectors(new Date(), true),
  ]);

  return (
    <PageContainer scrollable>
      <div className="flex w-full flex-1 flex-col gap-4">
        <Breadcrumbs
          items={[
            { title: t("navigation.dashboard"), link: "/dashboard" },
            { title: t("navigation.settings"), link: "/dashboard/settings" },
            {
              title: t("avoInsights.title"),
              link: "/dashboard/settings/avo-insights",
            },
          ]}
        />
        <PageHeader text={t("avoInsights.settingsDescription")} />
        <AvoInsightsSettingsForm
          initial={settings}
          detectors={detectors.map(
            ({ id, label, appName, appDisplayName, category }) => ({
              id,
              label,
              appName,
              appDisplayName,
              category,
            }),
          )}
          regional={regionalOccasionOptions(
            general.address?.addressCountry ?? general.country,
            general.address?.addressRegion,
          )}
        />
      </div>
    </PageContainer>
  );
}
