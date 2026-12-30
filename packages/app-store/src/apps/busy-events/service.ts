import { getI18nAsync } from "@hacado/i18n/server";
import { getLoggerFactory, LoggerFactory } from "@hacado/logger";
import {
  AppAIToolDefinition,
  CalendarBusyTime,
  ConnectedAppData,
  ConnectedAppRequestError,
  ConnectedAppStatusWithText,
  ConnectedAppUninstallResult,
  IAvoActionProvider,
  ICalendarBusyTimeProvider,
  IConnectedApp,
  IConnectedAppProps,
} from "@hacado/types/apps";
import {
  Schedule,
  ScheduleOverride,
} from "@hacado/types/configuration/schedule";
import { WithDatabaseId } from "@hacado/types/database";
import { WeekIdentifier } from "@hacado/types/general";
import { readHttpQuery } from "@hacado/utils/http-query";
import {
  eachOfInterval,
  getWeekIdentifier,
  parseTime,
} from "@hacado/utils/time";
import { ObjectId } from "mongodb";
import { parseAvoAction, rejectUnknownAvoAction } from "../../lib/avo-action";
import {
  BUSY_EVENTS_AI_TOOL_DEFINITIONS,
  executeBusyEventsAiTool,
} from "./ai/tools";
import {
  BusyEventsSchedule,
  BusyEventsStatusResponse,
  GetWeeklyBusyEventsRequest,
  getWeeklyBusyEventsRequestSchema,
  SetBusyEventsAction,
  setBusyEventsActionSchema,
  SetBusyEventsActionType,
} from "./models";
import {
  BusyEventsAdminAllKeys,
  BusyEventsAdminKeys,
  BusyEventsAdminNamespace,
  BusyEventsPublicKeys,
  busyEventsPublicNamespace,
  BusyEventsPublicNamespace,
} from "./translations/types";

export const BUSY_EVENTS_COLLECTION_NAME = "busy-events";

type BusyEventsEntity = WithDatabaseId<ScheduleOverride> & {
  appId: string;
};

export default class BusyEventsConnectedApp
  implements IConnectedApp, ICalendarBusyTimeProvider, IAvoActionProvider
{
  protected readonly loggerFactory: LoggerFactory;

  public constructor(protected readonly props: IConnectedAppProps) {
    this.loggerFactory = getLoggerFactory(
      "BusyEventsConnectedApp",
      props.organizationId,
    );
  }

  public async install(appData: ConnectedAppData): Promise<void> {
    const logger = this.loggerFactory("install");
    logger.debug({ appId: appData._id }, "Installing busy events app");

    const db = await this.props.getDbConnection();
    const collection = db.collection<BusyEventsEntity>(
      BUSY_EVENTS_COLLECTION_NAME,
    );

    logger.debug({ appId: appData._id }, "Busy events collection created");

    const indexes = {
      organizationId_appId_week_1: { organizationId: 1, appId: 1, week: 1 },
      appId_week_1: { appId: 1, week: 1 },
    };

    logger.debug({ appId: appData._id }, "Creating indexes");
    for (const [name, index] of Object.entries(indexes)) {
      logger.debug(`Checking if index ${name} exists`);
      if (await collection.indexExists(name)) {
        logger.debug(`Index ${name} already exists`);
        continue;
      }

      logger.debug(`Creating index ${name}`);
      await collection.createIndex(index, { name });
      logger.debug(`Index ${name} created`);
    }

    logger.debug(
      { appId: appData._id },
      "Busy events app installed successfully",
    );
  }

  public async unInstall(
    appData: ConnectedAppData,
  ): Promise<ConnectedAppUninstallResult> {
    const logger = this.loggerFactory("unInstall");
    logger.debug({ appId: appData._id }, "Starting uninstall");

    try {
      const db = await this.props.getDbConnection();
      const collection = db.collection<BusyEventsEntity>(
        BUSY_EVENTS_COLLECTION_NAME,
      );

      logger.debug({ appId: appData._id }, "Deleting busy events");
      const deleteResult = await collection.deleteMany({
        appId: appData._id,
        organizationId: appData.organizationId,
      });

      logger.info(
        { appId: appData._id, deletedCount: deleteResult.deletedCount },
        "Deleted busy events",
      );

      const count = await collection.countDocuments({});
      logger.debug(
        { appId: appData._id, remainingCount: count },
        "Remaining documents in collection",
      );

      if (count === 0) {
        logger.debug({ appId: appData._id }, "Dropping empty collection");
        await db.dropCollection(BUSY_EVENTS_COLLECTION_NAME);
      }

      logger.info({ appId: appData._id }, "Successfully uninstalled");
      return { success: true, code: "ok" };
    } catch (error) {
      logger.error({ appId: appData._id, error }, "Error during uninstall");
      throw error;
    }
  }

  public getRequiredPermissionForAdminCall() {
    return { resource: "app", action: "useUser" } as const;
  }

  public getRequiredPermissionForAvoAction() {
    return { resource: "app", action: "useUser" } as const;
  }

  public async processAvoAction(
    appData: ConnectedAppData,
    action: string,
    payload: Record<string, unknown>,
  ) {
    if (action !== SetBusyEventsActionType) rejectUnknownAvoAction(action);

    const data = parseAvoAction(
      setBusyEventsActionSchema,
      payload,
      "invalid_request",
    );

    await this.processSetBusyEvents(appData, data);
  }

  public async processAdminCall(
    appData: ConnectedAppData,
    slug: string[],
    request: Request,
  ) {
    const path = slug.join("/");
    if (path === "connect" && request.method === "POST") {
      return Response.json(await this.processDefaultRequest(appData));
    }

    const isRead = path === "weeks" && request.method === "GET";
    const isWrite = path === "weeks" && request.method === "PUT";
    if (!isRead && !isWrite) return undefined;

    const input: unknown = isRead
      ? readHttpQuery(request)
      : await request.json();

    if (isRead) {
      const result = getWeeklyBusyEventsRequestSchema.safeParse(input);
      if (!result.success) {
        throw new ConnectedAppRequestError(
          "invalid_request",
          { input },
          400,
          result.error.message,
        );
      }

      return Response.json(
        await this.processGetWeeklyBusyEvents(appData, result.data),
      );
    }

    const result = setBusyEventsActionSchema.safeParse(input);
    if (!result.success) {
      throw new ConnectedAppRequestError(
        "invalid_request",
        { input },
        400,
        result.error.message,
      );
    }

    await this.processSetBusyEvents(appData, result.data);
    return Response.json(null);
  }

  /**
   * @appApi
   * summary: Get weekly busy events
   * action: GetWeeklyBusyEventsRequestType
   * route: weeks
   * httpMethod: get
   * request: getWeeklyBusyEventsRequestSchema
   * response: BusyEventsSchedule
   */
  private async processGetWeeklyBusyEvents(
    appData: ConnectedAppData,
    data: GetWeeklyBusyEventsRequest,
  ): Promise<BusyEventsSchedule> {
    const logger = this.loggerFactory("admin");
    logger.debug(
      { appId: appData._id, week: data.week },
      "Getting weekly busy events",
    );

    const result = await this.getWeekBusyEvents(appData._id, data.week);
    logger.debug(
      { appId: appData._id, week: data.week, eventCount: result.length },
      "Retrieved weekly busy events",
    );

    return result;
  }

  /**
   * @appApi
   * summary: Set weekly busy events
   * action: SetBusyEventsActionType
   * route: weeks
   * httpMethod: put
   * request: setBusyEventsActionSchema
   * response: "null"
   */
  private async processSetBusyEvents(
    appData: ConnectedAppData,
    data: SetBusyEventsAction,
  ): Promise<void> {
    const logger = this.loggerFactory("admin");
    logger.debug(
      { appId: appData._id, week: data.week, eventCount: data.events.length },
      "Setting busy events",
    );

    await this.setBusyEvents(appData._id, data.week, data.events);
    logger.info(
      { appId: appData._id, week: data.week },
      "Successfully set busy events",
    );
  }

  /**
   * @appApi
   * summary: Connect busy events
   * action: DefaultRequestType
   * route: connect
   * httpMethod: post
   * request: defaultRequestSchema
   * response: BusyEventsStatusResponse
   */
  private async processDefaultRequest(
    appData: ConnectedAppData,
  ): Promise<BusyEventsStatusResponse> {
    const logger = this.loggerFactory("admin");
    logger.debug({ appId: appData._id }, "Processing default request");
    const status: ConnectedAppStatusWithText<
      BusyEventsAdminNamespace,
      BusyEventsAdminKeys
    > = {
      status: "connected",
      statusText:
        "app_busy-events_admin.statusText.successfully_set_up" satisfies BusyEventsAdminAllKeys,
    };

    this.props.update({ ...status });
    logger.info(
      { appId: appData._id, status: status.status },
      "App status updated",
    );

    return status;
  }

  protected async getWeekBusyEvents(
    appId: string,
    weekIdentifier: WeekIdentifier,
  ): Promise<Schedule> {
    const logger = this.loggerFactory("getWeekBusyEvents");
    logger.debug({ appId, week: weekIdentifier }, "Getting week busy events");

    try {
      const db = await this.props.getDbConnection();
      const collection = db.collection<BusyEventsEntity>(
        BUSY_EVENTS_COLLECTION_NAME,
      );

      const result = await collection.findOne({
        appId,
        week: weekIdentifier,
        organizationId: this.props.organizationId,
      });

      const schedule = result?.schedule || [];
      logger.debug(
        { appId, week: weekIdentifier, eventCount: schedule.length },
        "Found week busy events",
      );

      return schedule;
    } catch (error) {
      logger.error(
        { appId, week: weekIdentifier, error },
        "Error getting week busy events",
      );

      throw error;
    }
  }

  protected async setBusyEvents(
    appId: string,
    week: WeekIdentifier,
    schedule: Schedule,
  ): Promise<void> {
    const logger = this.loggerFactory("setBusyEvents");
    logger.debug(
      { appId, week, scheduleLength: schedule.length },
      "Setting busy events",
    );

    try {
      const db = await this.props.getDbConnection();
      const events = db.collection<BusyEventsEntity>(
        BUSY_EVENTS_COLLECTION_NAME,
      );

      const updateResult = await events.updateOne(
        {
          week,
          appId,
          organizationId: this.props.organizationId,
        },
        {
          $set: {
            schedule,
          },
          $setOnInsert: {
            appId,
            week,
            _id: new ObjectId().toString(),
          },
        },
        { upsert: true },
      );

      logger.debug(
        {
          appId,
          week,
          matchedCount: updateResult.matchedCount,
          modifiedCount: updateResult.modifiedCount,
          upsertedCount: updateResult.upsertedCount,
        },
        "Update result",
      );
    } catch (error) {
      logger.error({ appId, week, error }, "Error setting busy events");
      throw error;
    }
  }

  public async getBusyTimes(
    { _id: appId }: ConnectedAppData,
    start: Date,
    end: Date,
  ): Promise<CalendarBusyTime[]> {
    const logger = this.loggerFactory("getBusyTimes");
    const t = await getI18nAsync<
      BusyEventsPublicNamespace,
      BusyEventsPublicKeys
    >(busyEventsPublicNamespace);

    logger.debug(
      {
        appId,
        start: start.toISOString(),
        end: end.toISOString(),
      },
      "Getting busy times",
    );

    try {
      const days = eachOfInterval(start, end, "day");
      logger.debug({ appId, dayCount: days.length }, "Processing days");

      const weekMap = days.reduce(
        (map, day) => ({
          ...map,
          [day.toISODate()!]: getWeekIdentifier(day),
        }),
        {} as Record<string, WeekIdentifier>,
      );

      const weeks = Array.from(
        new Set(Object.values(weekMap).map((week) => week)),
      );

      logger.debug(
        { appId, weekCount: weeks.length, weeks },
        "Unique weeks found",
      );

      const db = await this.props.getDbConnection();
      const busyEvents = db.collection<BusyEventsEntity>(
        BUSY_EVENTS_COLLECTION_NAME,
      );

      logger.debug({ appId, weeks }, "Querying database for weeks");
      const weeksOverrides = await busyEvents
        .find({
          appId,
          week: {
            $in: weeks,
          },
          organizationId: this.props.organizationId,
        })
        .toArray();

      logger.debug(
        { appId, overrideCount: weeksOverrides.length },
        "Found week overrides in database",
      );

      const weeksOverridesMap = weeksOverrides.reduce(
        (map, weeksOverride) => ({
          ...map,
          [weeksOverride.week]: weeksOverride.schedule,
        }),
        {} as Record<WeekIdentifier, Schedule>,
      );

      const events = days.flatMap((day) => {
        const week = getWeekIdentifier(day);
        const weekEvents = weeksOverridesMap[week];

        const weekDay = day.weekday;
        const dayEvents = weekEvents?.find(
          (s) => s.weekDay === weekDay,
        )?.shifts;

        if (!dayEvents) return [];

        return dayEvents.map((event, index) => ({
          endAt: day.set(parseTime(event.end)).toJSDate(),
          startAt: day.set(parseTime(event.start)).toJSDate(),
          uid: `busy-event-${day.toISODate()}-${index}`,
          title: t("eventTitle"),
        }));
      });

      logger.info(
        {
          appId,
          eventCount: events.length,
        },
        "Generated busy time events",
      );

      return events;
    } catch (error) {
      logger.error({ appId, error }, "Error getting busy times");
      throw error;
    }
  }

  public async listAITools(
    _appData: ConnectedAppData,
  ): Promise<AppAIToolDefinition[]> {
    return BUSY_EVENTS_AI_TOOL_DEFINITIONS;
  }

  public async executeAITool(
    appData: ConnectedAppData,
    name: string,
    args: Record<string, unknown>,
  ): Promise<unknown> {
    return executeBusyEventsAiTool(name, args, {
      appData,
      getWeeklyEvents: (data, week) =>
        this.processGetWeeklyBusyEvents(data, { week }),
    });
  }
}
