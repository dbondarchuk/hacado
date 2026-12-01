import { getServicesContainer } from "@/app/utils";
import { getI18nAsync } from "@hacado/i18n/server";
import { TabEmptyState } from "@hacado/ui-admin-kit/page";
import { Suspense } from "react";
import {
  CustomerPackageCard,
  CustomerPackageCardSkeleton,
} from "./customer-package-card";

const PackagesListSkeleton = () => {
  return (
    <div className="flex flex-col gap-3">
      <CustomerPackageCardSkeleton />
      <CustomerPackageCardSkeleton />
      <CustomerPackageCardSkeleton />
    </div>
  );
};

const PackagesList = async ({ customerId }: { customerId: string }) => {
  const t = await getI18nAsync("admin");
  const servicesContainer = await getServicesContainer();
  const { items } = await servicesContainer.packagesService.getCustomerPackages(
    {
      customerId,
      offset: 0,
      limit: 50,
    },
  );

  if (!items.length) {
    return (
      <TabEmptyState
        title={t("catalog.packages.customer.noPackages")}
        description={t("catalog.packages.customer.noPackagesDescription")}
      />
    );
  }

  return (
    <div className="flex flex-col gap-3">
      {items.map((pkg) => (
        <CustomerPackageCard key={pkg._id} pkg={pkg} />
      ))}
    </div>
  );
};

export const CustomerPackagesList = ({
  customerId,
}: {
  customerId: string;
}) => {
  return (
    <Suspense fallback={<PackagesListSkeleton />}>
      <PackagesList customerId={customerId} />
    </Suspense>
  );
};
