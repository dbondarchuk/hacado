import { appsApi } from "@hacado/api-sdk/admin/apps";
import {
  Schedule,
  ScheduleDaySource,
  ScheduleRecurrenceInfo,
  ScheduleWeekDay,
} from "@hacado/types/configuration/schedule";
import { WeekIdentifier } from "@hacado/types/general";

export const getWeeklySchedule = async (
  appId: string,
  weekIdentifier: WeekIdentifier,
  memberId?: string,
) => {
  return (await appsApi.callAdminApp(appId, "weeks", {
    method: "GET",
    query: {
      week: weekIdentifier,
      memberId,
    },
  })) as {
    schedule: Schedule;
    isDefault: boolean;
    daySources?: Record<number, ScheduleDaySource>;
    holidays?: ScheduleWeekDay[];
    recurrence?: ScheduleRecurrenceInfo | null;
  };
};

export const updateWeeklySchedule = async (
  appId: string,
  weekIdentifier: WeekIdentifier,
  schedule: Schedule,
  memberId?: string,
) => {
  await appsApi.callAdminApp(appId, "schedules", {
    method: "PUT",
    data: {
      schedules: {
        [weekIdentifier]: schedule,
      },
      replaceExisting: true,
      memberId,
    },
  });
};

export const setCompanyHolidays = async (
  appId: string,
  weekIdentifier: WeekIdentifier,
  holidays: ScheduleWeekDay[],
) => {
  await appsApi.callAdminApp(appId, `weeks/${weekIdentifier}/holidays`, {
    method: "PUT",
    data: {
      holidays,
    },
  });
};

export const resetWeeklySchedule = async (
  appId: string,
  week: WeekIdentifier,
  memberId?: string,
) => {
  await appsApi.callAdminApp(appId, `weeks/${week}`, {
    method: "DELETE",
    query: { memberId },
  });
};

export const resetAllWeeklySchedule = async (
  appId: string,
  week: WeekIdentifier,
  memberId?: string,
) => {
  await appsApi.callAdminApp(appId, `weeks/${week}/future`, {
    method: "DELETE",
    query: { memberId },
  });
};

export const removeRecurringWeeklySchedule = async (
  appId: string,
  exceptionId: string,
  memberId?: string,
) => {
  await appsApi.callAdminApp(
    appId,
    `recurrences/${encodeURIComponent(exceptionId)}`,
    {
      method: "DELETE",
      query: { memberId },
    },
  );
};

export const copyWeeklySchedule = async (
  appId: string,
  fromWeek: WeekIdentifier,
  toWeek: WeekIdentifier,
  memberId?: string,
) => {
  const fromSchedule = await getWeeklySchedule(appId, fromWeek, memberId);
  if (fromSchedule.isDefault) {
    throw new Error(`Week ${fromWeek} does not have custom schedule`);
  }

  await appsApi.callAdminApp(appId, "schedules", {
    method: "PUT",
    data: {
      schedules: {
        [toWeek]: fromSchedule.schedule,
      },
      replaceExisting: true,
      memberId,
    },
  });

  if (!memberId) {
    await setCompanyHolidays(appId, toWeek, fromSchedule.holidays ?? []);
  }
};

export const repeatWeeklySchedule = async (
  appId: string,
  week: WeekIdentifier,
  interval: number,
  maxWeek: WeekIdentifier,
  replaceExisting?: boolean,
  memberId?: string,
) => {
  await appsApi.callAdminApp(appId, "recurrences", {
    method: "POST",
    data: {
      week,
      interval,
      maxWeek,
      replaceExisting,
      memberId,
    },
  });
};
