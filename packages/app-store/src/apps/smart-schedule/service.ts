import { getLoggerFactory, LoggerFactory } from "@hacado/logger";
import {
  ConnectedAppData,
  ConnectedAppError,
  ConnectedAppRequestError,
  ConnectedAppStatusWithText,
  IAvailabilityProvider,
  IConnectedApp,
  IConnectedAppProps,
} from "@hacado/types/apps";
import { Period, TimeSlot } from "@hacado/types/booking";
import { DaySchedule } from "@hacado/types/configuration/schedule";
import { parseTime } from "@hacado/types/utils";
import { DateTime } from "luxon";
import {
  SmartScheduleConfiguration,
  smartScheduleConfigurationSchema,
} from "./models";
import { SmartScheduleAdminAllKeys } from "./translations/types";
import { getAvailableTimeSlotsWithPriority } from "./utils";

export default class SmartScheduleConnectedApp
  implements IConnectedApp<SmartScheduleConfiguration>, IAvailabilityProvider
{
  protected readonly loggerFactory: LoggerFactory;

  public constructor(protected readonly props: IConnectedAppProps) {
    this.loggerFactory = getLoggerFactory(
      "SmartScheduleConnectedApp",
      props.organizationId,
    );
  }

  /**
   * @appApi
   * summary: Update configuration
   * route: configuration
   * method: put
   * request: smartScheduleConfigurationSchema
   * response: ConnectedAppStatusWithText
   */
  private async configure(
    appData: ConnectedAppData,
    data: SmartScheduleConfiguration,
  ): Promise<ConnectedAppStatusWithText> {
    const logger = this.loggerFactory("admin");

    logger.debug(
      {
        appId: appData._id,
        data,
      },
      "Processing Smart Schedule configuration request",
    );

    const parsed = smartScheduleConfigurationSchema.safeParse(data);
    if (!parsed.success) {
      throw new ConnectedAppRequestError(
        "invalid_smart_schedule_configuration",
        { error: parsed.error },
        400,
        parsed.error.message,
      );
    }

    try {
      const status: ConnectedAppStatusWithText = {
        status: "connected",
        statusText:
          "app_smart-schedule_admin.statusText.successfully_connected" satisfies SmartScheduleAdminAllKeys,
      };

      this.props.update({
        data: parsed.data,
        ...status,
      });

      logger.info(
        { appId: appData._id, data },
        "Successfully configured Smart Schedule",
      );

      return status;
    } catch (e: any) {
      logger.error(
        { appId: appData._id, error: e?.message || e?.toString() },
        "Error processing Smart Schedule configuration request",
      );

      const status: ConnectedAppStatusWithText = {
        status: "failed",
        statusText:
          e instanceof ConnectedAppError
            ? {
                key: e.key,
                args: e.args,
              }
            : ("app_smart-schedule_admin.statusText.error_processing_configuration" satisfies SmartScheduleAdminAllKeys),
      };

      this.props.update({
        ...status,
      });

      return status;
    }
  }

  public getRequiredPermissionForAdminCall() {
    return { resource: "app", action: "useCompany" } as const;
  }

  public async processAdminCall(
    appData: ConnectedAppData,
    slug: string[],
    request: Request,
  ) {
    if (
      slug.length !== 1 ||
      slug[0] !== "configuration" ||
      request.method !== "PUT"
    ) {
      return undefined;
    }

    return Response.json(await this.configure(appData, await request.json()));
  }

  public async getAvailability(
    appData: ConnectedAppData<SmartScheduleConfiguration>,
    start: Date,
    end: Date,
    duration: number,
    events: Period[],
    schedule: Record<string, DaySchedule>,
  ): Promise<TimeSlot[]> {
    const logger = this.loggerFactory("getAvailability");

    logger.debug(
      { appId: appData._id, start, end, duration },
      "Getting availability with Smart Schedule",
    );

    const { general: generalConfig, booking: bookingConfig } =
      await this.props.services.configurationService.getConfigurations(
        "general",
        "booking",
      );

    const config = appData.data;
    const customSlots = bookingConfig?.customSlotTimes?.map((x) =>
      parseTime(x),
    );

    let servicesDurations: number[] | undefined = undefined;
    if (config?.maximizeForOption) {
      const service = await this.props.services.catalogService.getService(
        config.maximizeForOption,
      );

      if (service?.durationType === "fixed") {
        servicesDurations = [service.duration];
      }
    }

    const availability = getAvailableTimeSlotsWithPriority({
      events: events.map((event) => ({
        ...event,
        startAt: DateTime.fromJSDate(event.startAt),
        endAt: DateTime.fromJSDate(event.endAt),
      })),
      duration,
      schedule,
      configuration: {
        timeZone: generalConfig.timeZone || DateTime.now().zoneName!,
        breakDuration: bookingConfig?.breakDuration ?? 0,
        slotStart: bookingConfig?.slotStart ?? 15,
        allowSkipBreak: config?.allowSkipBreak,
        filterLowPrioritySlots: true,
        lowerPriorityIfNoFollowingBooking: true,
        discourageLargeGaps: true,
        allowSmartSlotStarts: config?.allowSmartSlotStarts,
        preferBackToBack: config?.preferBackToBack,
        preferLaterStarts: config?.preferLaterStartsEarlierEnds,
        preferEarlierEnds: config?.preferLaterStartsEarlierEnds,
        customSlots,
      },
      start: DateTime.fromJSDate(start),
      end: DateTime.fromJSDate(end),
      allServiceDurations: servicesDurations, //  servicesDurations
    });

    return availability;
  }
}
