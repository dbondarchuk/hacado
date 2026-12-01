import { getServicesContainer } from "@/app/utils";
import type { TimeGrouping } from "@hacado/types/financials";
import { FinancialsOverviewClient } from "./financials-overview-client";

type FinancialsOverviewProps = {
  searchParams: {
    start: Date;
    end: Date;
    timeGrouping: string;
  };
};

export async function FinancialsOverview({
  searchParams,
}: FinancialsOverviewProps) {
  const services = await getServicesContainer();
  const dateRange = {
    start: searchParams.start || undefined,
    end: searchParams.end || undefined,
  };

  const timeGrouping = (searchParams.timeGrouping as TimeGrouping) || "day";
  const [financials, bookingProgress] = await Promise.all([
    services.paymentsService.getFinancialOverview({
      range: dateRange,
      timeGrouping,
    }),
    services.paymentsService.getBookingTrackingOverview({
      range: dateRange,
      timeGrouping,
    }),
  ]);

  return (
    <FinancialsOverviewClient
      financialMetrics={financials.metrics}
      revenueOverTime={financials.revenueOverTime}
      serviceDistribution={financials.serviceDistribution}
      customerData={financials.customerData}
      bookingStats={bookingProgress.bookingStats}
      abandonmentBookingStepBreakdown={
        bookingProgress.abandonmentBookingStepBreakdown
      }
      enteredBookingStepBreakdown={bookingProgress.enteredBookingStepBreakdown}
      bookingStatsOverTime={bookingProgress.bookingStatsOverTime}
      bookingConversionStats={bookingProgress.bookingConversionStats}
      loading={false}
    />
  );
}
