"use client";

import {
  demoBookingCatalog,
  demoMembers,
  demoServices,
} from "@/lib/demo-booking";
import type { DemoGenerationContext } from "@/lib/types";
import { BookingSimulationProvider } from "@hacado/page-builder/booking/simulation";
import { ConfigContext } from "@hacado/ui/context";
import { useContext, useMemo } from "react";

export function DemoBookingProvider({
  brief,
  children,
}: {
  brief: DemoGenerationContext;
  children: React.ReactNode;
}) {
  const config = useContext(ConfigContext);
  const simulation = useMemo(
    () => ({
      options: {
        options: demoServices(brief.services),
        catalog: demoBookingCatalog(brief.services),
        members: demoMembers,
        fieldsSchema: {},
        showPromoCode: false,
        smsText: { notifications: false, reminders: false, other: false },
      },
      notice: `Availability is simulated. No appointment will be created.${brief.services.some((item) => !item.durationMinutes) ? " Services without a specified duration use 30 minutes for this demo." : ""}`,
      payment: brief.demoPayment,
      confirmation: {
        title: "Simulated booking complete",
        description:
          "No payment was taken, no appointment was created, and no confirmation will be sent.",
      },
    }),
    [brief.services, brief.demoPayment],
  );

  return (
    <ConfigContext.Provider
      value={{
        ...config,
        config: {
          ...config.config,
          currency: brief.demoPayment?.currency ?? config.config.currency,
        },
      }}
    >
      <BookingSimulationProvider value={simulation}>
        {children}
      </BookingSimulationProvider>
    </ConfigContext.Provider>
  );
}
