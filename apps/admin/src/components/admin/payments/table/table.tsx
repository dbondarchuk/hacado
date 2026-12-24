import { getServicesContainer } from "@/app/utils";
import {
  paymentsSearchParams,
  paymentsSearchParamsCache,
} from "@hacado/api-sdk/admin/search-params/payments";
import { getI18nAsync } from "@hacado/i18n/server";
import { PaymentMobileCard } from "@hacado/ui-admin-kit/payments";
import { DataTable } from "@hacado/ui-admin/data-table";
import { AddPaymentButton } from "../add-payment-button";
import { columns } from "./columns";

export const PaymentsTable: React.FC<{
  customerId?: string;
  showAddPayment?: boolean;
}> = async ({ customerId, showAddPayment = false }) => {
  const t = await getI18nAsync("admin");
  const page = paymentsSearchParamsCache.get("page");
  const limit = paymentsSearchParamsCache.get("limit");
  const sort = paymentsSearchParamsCache.get("sort");
  const search = paymentsSearchParamsCache.get("search") || undefined;
  const start = paymentsSearchParamsCache.get("start") || undefined;
  const end = paymentsSearchParamsCache.get("end") || undefined;
  const customerIds = paymentsSearchParamsCache.get("customerId") || undefined;
  const appointmentIds =
    paymentsSearchParamsCache.get("appointmentId") || undefined;

  const type = paymentsSearchParamsCache.get("type") || undefined;
  const method = paymentsSearchParamsCache.get("method") || undefined;
  const status = paymentsSearchParamsCache.get("status") || undefined;

  const offset = (page - 1) * limit;

  const servicesContainer = await getServicesContainer();
  const res = await servicesContainer.paymentsService.list({
    offset,
    limit,
    sort,
    search,
    range: { start, end },
    customerId: customerId ?? customerIds?.[0],
    appointmentId: appointmentIds?.[0],
    type,
    method,
    status,
  });

  return (
    <DataTable
      columns={columns}
      data={res.items}
      totalItems={res.total}
      sortSchemaDefault={paymentsSearchParams.sort.defaultValue}
      MobileCard={PaymentMobileCard}
      emptyState={
        showAddPayment
          ? {
              title: t("paymentsList.empty"),
              action: (
                <AddPaymentButton
                  customerId={customerId}
                  labelKey={
                    customerId
                      ? "customers.addPayment"
                      : "paymentsList.addPayment"
                  }
                  standalone
                />
              ),
            }
          : undefined
      }
    />
  );
};
