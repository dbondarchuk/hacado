import { appsApi } from "@hacado/api-sdk/admin/apps";
import { Schedule } from "@hacado/types/configuration/schedule";
import { WeekIdentifier } from "@hacado/types/general";

export const getWeeklyEvents = async (
  appId: string,
  weekIdentifier: WeekIdentifier,
) => {
  return appsApi.callAdminApp<Schedule>(appId, "weeks", {
    method: "GET",
    query: { week: weekIdentifier },
  });
};

export const setEvents = async (
  appId: string,
  week: WeekIdentifier,
  events: Schedule,
) => {
  await appsApi.callAdminApp(appId, "weeks", {
    method: "PUT",
    data: { events, week },
  });
};
