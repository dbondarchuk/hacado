import { Appointment } from "@hacado/types/booking";
import { DateTime } from "luxon";
import { AppointmentReminder } from "./models";
import { AppointmentRemindersAdminAllKeys } from "./translations/types";

type AppointmentReminderTiming = {
  type: AppointmentReminder["type"];
  weeks?: number | null;
  days?: number | null;
  hours?: number | null;
  minutes?: number | null;
  time?: { hour?: number | null; minute?: number | null } | null;
};

export const shiftAppointmentReminderTime = (
  appointmentReminder: AppointmentReminderTiming,
  appointmentDateTime: DateTime,
) => {
  const weeks = appointmentReminder.weeks ?? 0;
  const days = appointmentReminder.days ?? 0;
  const hours = appointmentReminder.hours ?? 0;
  const minutes = appointmentReminder.minutes ?? 0;

  switch (appointmentReminder.type) {
    case "timeBefore":
      return appointmentDateTime.minus({ weeks, days, hours, minutes });
    case "timeAfter":
      return appointmentDateTime.plus({ weeks, days, hours, minutes });
    case "atTimeBefore":
      return appointmentDateTime.minus({ weeks, days }).set({
        hour: appointmentReminder.time?.hour ?? 0,
        minute: appointmentReminder.time?.minute ?? 0,
        second: 0,
        millisecond: 0,
      });
    case "atTimeAfter":
      return appointmentDateTime.plus({ weeks, days }).set({
        hour: appointmentReminder.time?.hour ?? 0,
        minute: appointmentReminder.time?.minute ?? 0,
        second: 0,
        millisecond: 0,
      });
    default:
      throw new Error(
        `Unsupported appointment reminder type: ${(appointmentReminder as { type?: string }).type}`,
      );
  }
};

export const isFollowUpAppointmentReminderType = (
  type: AppointmentReminder["type"],
) => type === "timeAfter" || type === "atTimeAfter";

/**
 * Reminders count from the appointment's start, and follow-ups count from its end.
 * `appointment.endAt` is the start plus the booked duration.
 */
export const calculateAppointmentReminderTime = (
  appointmentReminder: AppointmentReminder,
  appointment: Appointment,
) => {
  const anchor = isFollowUpAppointmentReminderType(appointmentReminder.type)
    ? appointment.endAt
    : appointment.dateTime;

  return shiftAppointmentReminderTime(
    appointmentReminder,
    DateTime.fromJSDate(anchor).setZone(appointment.timeZone),
  );
};

export const getAppointmentReminderHandledBy = (
  appointmentReminder: Pick<AppointmentReminder, "type" | "name">,
) => {
  const key = (
    isFollowUpAppointmentReminderType(appointmentReminder.type)
      ? "app_appointment-reminders_admin.handlers.followUp"
      : "app_appointment-reminders_admin.handlers.reminder"
  ) satisfies AppointmentRemindersAdminAllKeys;

  return {
    key,
    args: {
      appointmentReminderName: appointmentReminder.name,
    },
  };
};

export const compareAppointmentCount = (
  appointmentReminder: AppointmentReminder,
  appointmentCount: number,
) => {
  if (
    appointmentReminder.appointmentCount &&
    appointmentReminder.appointmentCount.type !== "none" &&
    appointmentReminder.appointmentCount.count
  ) {
    switch (appointmentReminder.appointmentCount.type) {
      case "lessThan":
        return appointmentCount < appointmentReminder.appointmentCount.count;
      case "equalTo":
        return appointmentCount === appointmentReminder.appointmentCount.count;
      case "greaterThan":
        return appointmentCount > appointmentReminder.appointmentCount.count;
      case "lessThanOrEqualTo":
        return appointmentCount <= appointmentReminder.appointmentCount.count;
      case "greaterThanOrEqualTo":
        return appointmentCount >= appointmentReminder.appointmentCount.count;
    }
  }

  return true;
};
