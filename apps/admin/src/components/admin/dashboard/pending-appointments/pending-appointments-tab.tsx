import { getServicesContainer, getSession } from "@/app/utils";
import { getI18nAsync } from "@hacado/i18n/server";
import { AppointmentPendingRow } from "@hacado/ui-admin-kit/appointments";
import { TabEmptyState } from "@hacado/ui-admin-kit/page";
import { Link } from "@hacado/ui/link";
import {
  canUpdateAppointments,
  resolveUpdatableAppointmentMemberId,
} from "@hacado/utils/permissions";
import { DateTime } from "luxon";
import { redirect } from "next/navigation";
import React from "react";

export const PendingAppointmentsTab: React.FC = async () => {
  const session = await getSession();
  if (!canUpdateAppointments(session?.user)) {
    redirect("/dashboard");
  }

  const t = await getI18nAsync("admin");
  const servicesContainer = await getServicesContainer();
  const beforeNow = DateTime.now().minus({ hours: 1 }).toJSDate();
  const memberId = resolveUpdatableAppointmentMemberId(session.user);
  const pendingAppointments =
    await servicesContainer.bookingService.getPendingAppointments(
      20,
      beforeNow,
      memberId,
    );

  const { timeZone } =
    await servicesContainer.configurationService.getConfiguration("general");

  if (pendingAppointments.total === 0) {
    return (
      <TabEmptyState
        title={t("dashboard.appointments.allReviewed")}
        description={t("dashboard.appointments.allReviewedDescription")}
        action={
          <Link
            href="/dashboard"
            button
            variant="default"
            className="rounded-full px-5"
          >
            {t("dashboard.appointments.returnToOverview")}
          </Link>
        }
      />
    );
  }

  return (
    <div className="overflow-hidden rounded-2xl border border-border/70 bg-card">
      {pendingAppointments.items.map((appointment, index) => (
        <AppointmentPendingRow
          key={appointment._id}
          timeZone={timeZone}
          appointment={appointment}
          className={index > 0 ? "border-t border-border/70" : undefined}
        />
      ))}
    </div>
  );
};
