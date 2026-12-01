"use client";

import { useI18n, useLocale } from "@hacado/i18n/client";
import {
  MobileRowCard,
  MobileRowCardChevronLink,
  MobileRowCardDetail,
} from "@hacado/ui-admin/data-table";
import { Badge } from "@hacado/ui/badge";
import { Checkbox } from "@hacado/ui/checkbox";
import { useTimeZone } from "@hacado/ui/context";
import { Row } from "@tanstack/react-table";
import { DateTime } from "luxon";
import {
  AppointmentReminder,
  readAppointmentReminderChannels,
} from "../models";
import {
  AppointmentRemindersAdminKeys,
  AppointmentRemindersAdminNamespace,
  appointmentRemindersAdminNamespace,
} from "../translations/types";
import { CellAction } from "./cell-action";

export function ReminderMobileCard({
  data: reminder,
  row,
}: {
  data: AppointmentReminder;
  row: Row<AppointmentReminder>;
}) {
  const t = useI18n<
    AppointmentRemindersAdminNamespace,
    AppointmentRemindersAdminKeys
  >(appointmentRemindersAdminNamespace);

  const tUi = useI18n("ui");
  const locale = useLocale();
  const timeZone = useTimeZone();
  const href = `/dashboard/communications/appointment-reminders/edit?id=${reminder._id}`;
  const channels = readAppointmentReminderChannels(reminder);
  const channelLabels = [
    channels.emailEnabled ? t("channels.email") : null,
    channels.textEnabled ? t("channels.text-message") : null,
  ].filter((label): label is string => Boolean(label));

  const updatedAt = DateTime.fromJSDate(new Date(reminder.updatedAt)).setZone(
    timeZone,
  );

  return (
    <MobileRowCard
      href={href}
      select={
        <Checkbox
          checked={row.getIsSelected()}
          onCheckedChange={(value) => row.toggleSelected(!!value)}
          aria-label={tUi("common.selectRow")}
        />
      }
      title={reminder.name}
      footer={
        <>
          <div className="min-w-0 flex-1 text-sm text-muted-foreground">
            {updatedAt.isValid
              ? t("table.mobile.updatedAt", {
                  date: updatedAt.toLocaleString(DateTime.DATETIME_MED, {
                    locale,
                  }),
                })
              : null}
          </div>
          <div className="flex shrink-0 items-center gap-1">
            <CellAction appointmentReminder={reminder} appId={reminder.appId} />
            <MobileRowCardChevronLink href={href} label={reminder.name} />
          </div>
        </>
      }
    >
      <MobileRowCardDetail label={t("table.columns.type")}>
        {t(`triggers.${reminder.type}`)}
      </MobileRowCardDetail>
      <MobileRowCardDetail label={t("table.columns.channel")}>
        {channelLabels.length ? (
          <div className="flex flex-wrap justify-end gap-1">
            {channelLabels.map((label) => (
              <Badge key={label} size="sm" variant="secondary">
                {label}
              </Badge>
            ))}
          </div>
        ) : (
          "-"
        )}
      </MobileRowCardDetail>
    </MobileRowCard>
  );
}

/** Structural prototype for AutoSkeleton — keep in sync with the live card layout. */
export function ReminderMobileCardSkeleton() {
  return (
    <MobileRowCard
      select={<div className="size-4 rounded-sm border" />}
      title="Reminder name"
      footer={
        <>
          <div className="min-w-0 flex-1 text-sm text-muted-foreground">
            Updated Jan 1, 2026, 10:00 AM
          </div>
          <div className="size-8 rounded-md border" />
        </>
      }
    >
      <MobileRowCardDetail label="Type">
        Time before appointment start
      </MobileRowCardDetail>
      <MobileRowCardDetail label="Channel">
        <div className="flex flex-wrap justify-end gap-1">
          <Badge size="sm" variant="secondary">
            Email
          </Badge>
        </div>
      </MobileRowCardDetail>
    </MobileRowCard>
  );
}
