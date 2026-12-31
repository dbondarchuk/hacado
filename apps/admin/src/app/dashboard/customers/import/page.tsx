import { CustomerImport } from "@/components/admin/customers/import";
import PageContainer from "@/components/admin/layout/page-container";
import { assertPageHasPermission } from "@/lib/auth/assert-page-permission";
import { getI18nAsync } from "@hacado/i18n/server";
import { PageHeader } from "@hacado/ui-admin/page-header";
import { Breadcrumbs } from "@hacado/ui/breadcrumbs";
import { Metadata } from "next/types";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getI18nAsync("admin");
  return {
    title: t("customerImport.title"),
  };
}

export default async function ImportCustomersPage() {
  await assertPageHasPermission("customer", "create");
  const t = await getI18nAsync("admin");
  const breadcrumbItems = [
    { title: t("assets.dashboard"), link: "/dashboard" },
    { title: t("customers.title"), link: "/dashboard/customers" },
    { title: t("customerImport.title"), link: "/dashboard/customers/import" },
  ];

  return (
    <PageContainer scrollable>
      <div className="flex w-full flex-1 flex-col gap-4">
        <Breadcrumbs items={breadcrumbItems} />
        <PageHeader text={t("customerImport.description")} />
        <CustomerImport />
      </div>
    </PageContainer>
  );
}
