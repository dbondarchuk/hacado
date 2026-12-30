import { checkRateLimit } from "@hacado/ai-core";
import { getLocale } from "@hacado/i18n/server";
import { getLoggerFactory, LoggerFactory } from "@hacado/logger";
import {
  AIAgentDescriptor,
  AIAgentRunContext,
  AIAgentRunResult,
  AppAIToolDefinition,
  ConnectedAppData,
  ConnectedAppRequestError,
  ConnectedAppStatusWithText,
  ConnectedAppUninstallResult,
  createAppProcessStream,
  CustomerAppointmentTextOffer,
  IAIAgentProvider,
  IAIToolsProvider,
  IAvoActionProvider,
  ICommunicationTemplatesProvider,
  IConnectedApp,
  IConnectedAppProps,
  ICustomerAppointmentTextMessage,
  IEventSubscriber,
  isAppProcessStream,
  IScheduled,
} from "@hacado/types/apps";
import { Appointment } from "@hacado/types/booking";
import { EventEnvelope } from "@hacado/types/events";
import { AppJobRequest } from "@hacado/types/jobs";
import { TemplateTemplatesList } from "@hacado/types/templates";
import { dispatchAppointmentEventPayload } from "@hacado/utils/appointment-event-dispatch";
import { parseJSON } from "@hacado/utils/fetch-with-json";
import { readHttpQuery } from "@hacado/utils/http-query";
import { matchAppAdminRoute } from "../../lib/admin-route";
import { parseAvoAction, rejectUnknownAvoAction } from "../../lib/avo-action";
import { getAppointmentReminderAiAction } from "./ai/actions";
import { runAppointmentReminderAiGenerate } from "./ai/run";
import {
  validateMergedAppointmentReminder,
  type AppointmentReminderAiDraftContext,
} from "./ai/schema";
import {
  APPOINTMENT_REMINDERS_AI_TOOL_DEFINITIONS,
  executeAppointmentRemindersAiTool,
} from "./ai/tools";
import { AppointmentRemindersJobProcessor } from "./job-processor";
import * as adminSchemas from "./models";
import {
  AppointmentReminder,
  AppointmentRemindersAiGenerateAction,
  AppointmentRemindersAiGenerateActionType,
  AppointmentRemindersJobPayload,
  AppointmentReminderUpdateModel,
} from "./models";
import { AppointmentRemindersRepository } from "./repository";
import { AppointmentRemindersTemplates } from "./templates";
import {
  AppointmentRemindersAdminKeys,
  AppointmentRemindersAdminNamespace,
} from "./translations/types";

const reminderAdminRoutes = [
  {
    method: "GET",
    path: "reminders",
    schema: adminSchemas.getAppointmentRemindersQuerySchema,
    action: adminSchemas.GetAppointmentRemindersActionType,
    input: "query",
  },
  {
    method: "GET",
    path: "reminders/:reminderId",
    schema: adminSchemas.getAppointmentReminderActionSchema,
    action: adminSchemas.GetAppointmentReminderActionType,
    input: "params",
  },
  {
    method: "POST",
    path: "reminders/bulk-deletions",
    schema: adminSchemas.deleteAppointmentRemindersActionSchema,
    action: adminSchemas.DeleteAppointmentRemindersActionType,
    input: "body",
  },
  {
    method: "DELETE",
    path: "reminders/:reminderId",
    schema: adminSchemas.deleteAppointmentRemindersActionSchema,
    action: adminSchemas.DeleteAppointmentRemindersActionType,
    input: "singleDelete",
  },
  {
    method: "POST",
    path: "reminders",
    schema: adminSchemas.createNewAppointmentReminderActionSchema,
    action: adminSchemas.CreateNewAppointmentReminderActionType,
    input: "reminder",
  },
  {
    method: "PUT",
    path: "reminders/:reminderId",
    schema: adminSchemas.updateAppointmentReminderActionSchema,
    action: adminSchemas.UpdateAppointmentReminderActionType,
    input: "update",
  },
  {
    method: "GET",
    path: "reminders/name-availability",
    schema: adminSchemas.checkUniqueAppointmentReminderNameActionSchema,
    action: adminSchemas.CheckUniqueAppointmentReminderNameActionType,
    input: "flatQuery",
  },
  {
    method: "GET",
    path: "configuration",
    schema: null,
    action: adminSchemas.GetAppDataActionType,
    input: "empty",
  },
  {
    method: "PUT",
    path: "configuration",
    schema: adminSchemas.setAppDataActionSchema,
    action: adminSchemas.SetAppDataActionType,
    input: "configuration",
  },
  {
    method: "POST",
    path: "ai/generate",
    schema: adminSchemas.appointmentRemindersAiGenerateActionSchema,
    action: adminSchemas.AppointmentRemindersAiGenerateActionType,
    input: "body",
  },
] as const;

export default class AppointmentRemindersConnectedApp
  implements
    IConnectedApp,
    IScheduled,
    IEventSubscriber,
    ICommunicationTemplatesProvider,
    ICustomerAppointmentTextMessage,
    IAIToolsProvider,
    IAIAgentProvider,
    IAvoActionProvider
{
  protected readonly loggerFactory: LoggerFactory;
  protected readonly repository: AppointmentRemindersRepository;
  protected readonly jobProcessor: AppointmentRemindersJobProcessor;

  public async getCustomerAppointmentTextOffer(
    appData: ConnectedAppData,
  ): Promise<CustomerAppointmentTextOffer> {
    const text = await this.repository.getTextMessageOffer(appData._id);
    return {
      notifications: false,
      reminders: text.reminders,
      other: text.other,
    };
  }

  public constructor(protected readonly props: IConnectedAppProps) {
    this.repository = new AppointmentRemindersRepository(props);
    this.jobProcessor = new AppointmentRemindersJobProcessor(props);
    this.loggerFactory = getLoggerFactory(
      "AppointmentRemindersConnectedApp",
      props.organizationId,
    );
  }

  public async onEvent(
    appData: ConnectedAppData,
    envelope: EventEnvelope,
  ): Promise<void> {
    await dispatchAppointmentEventPayload(envelope, {
      onAppointmentCreated: (appointment, confirmed) =>
        this.onAppointmentCreated(appData, appointment, confirmed),
      onAppointmentStatusChanged: (appointment) =>
        this.onAppointmentUpdated(appData, appointment),
      onAppointmentFullRescheduled: (appointment) =>
        this.onAppointmentUpdated(appData, appointment),
      onAppointmentSlotRescheduled: (appointment) =>
        this.onAppointmentUpdated(appData, appointment),
    });
  }

  public getRequiredPermissionForAdminCall() {
    return { resource: "app", action: "useCompany" } as const;
  }

  public getRequiredPermissionForAvoAction() {
    return { resource: "app", action: "useCompany" } as const;
  }

  public async processAvoAction(
    appData: ConnectedAppData,
    action: string,
    payload: Record<string, unknown>,
  ) {
    const schema = {
      [adminSchemas.CreateNewAppointmentReminderActionType]:
        adminSchemas.createNewAppointmentReminderActionSchema,
      [adminSchemas.UpdateAppointmentReminderActionType]:
        adminSchemas.updateAppointmentReminderActionSchema,
      [adminSchemas.DeleteAppointmentRemindersActionType]:
        adminSchemas.deleteAppointmentRemindersActionSchema,
    }[action];

    if (!schema) rejectUnknownAvoAction(action);

    const data = parseAvoAction(
      schema,
      payload,
      "invalid_appointment_reminders_request",
    );

    return this.runAdminOperation(appData, action, data);
  }

  public async processAdminCall(
    appData: ConnectedAppData,
    slug: string[],
    request: Request,
  ) {
    const match = matchAppAdminRoute(reminderAdminRoutes, slug, request.method);
    if (!match) return undefined;

    const { route, params } = match;
    let input: unknown;
    if (route.input === "query" || route.input === "flatQuery") {
      const query = readHttpQuery(request, ["sort", "channel", "type"]);
      input = route.input === "query" ? { query } : query;
    } else if (route.input === "params") input = { id: params.reminderId };
    else if (route.input === "singleDelete") {
      input = { ids: [params.reminderId] };
    } else if (route.input === "empty") input = {};
    else {
      const body: unknown = parseJSON(await request.text());
      if (route.input === "reminder") input = { appointmentReminder: body };
      else if (route.input === "update") {
        input = { id: params.reminderId, update: body };
      } else if (route.input === "configuration") input = { data: body };
      else input = body;
    }

    const parsed = route.schema?.safeParse(input);
    if (parsed && !parsed.success) {
      throw new ConnectedAppRequestError(
        "invalid_appointment_reminders_request",
        { request: input },
        400,
        parsed.error.message,
      );
    }

    const result = await this.runAdminOperation(
      appData,
      route.action,
      parsed?.data ?? {},
    );

    return isAppProcessStream(result) ? result : Response.json(result ?? null);
  }

  private async runAdminOperation(
    appData: ConnectedAppData,
    type: string,
    data: any,
  ) {
    const logger = this.loggerFactory("admin");
    logger.debug(
      { appId: appData._id, actionType: type },
      "Processing appointment reminders request",
    );

    try {
      switch (type) {
        case "get-app-data":
          return appData.data ?? null;
        case "set-app-data":
          await this.props.update({ data: data.data });
          return null;
        case "get-appointment-reminder":
          logger.debug(
            { appId: appData._id, appointmentReminderId: data.id },
            "Getting appointment reminder",
          );

          return await this.repository.getAppointmentReminder(
            appData._id,
            data.id,
          );

        case "get-appointment-reminders":
          logger.debug(
            { appId: appData._id, query: data.query },
            "Getting appointment reminders",
          );

          return await this.repository.getAppointmentReminders(
            appData._id,
            data.query,
          );

        case "delete-appointment-reminders":
          logger.debug(
            { appId: appData._id, appointmentReminderIds: data.ids },
            "Deleting appointment reminders",
          );

          return await this.deleteAppointmentReminders(appData, data.ids);

        case "create-appointment-reminder":
          logger.debug(
            {
              appId: appData._id,
              appointmentReminderName: data.appointmentReminder.name,
            },
            "Creating appointment reminder",
          );

          return await this.createAppointmentReminder(
            appData,
            data.appointmentReminder,
          );

        case "update-appointment-reminder":
          logger.debug(
            {
              appId: appData._id,
              appointmentReminderId: data.id,
              appointmentReminderName: data.update.name,
            },
            "Updating appointment reminder",
          );

          return await this.updateAppointmentReminder(
            appData,
            data.id,
            data.update,
          );

        case "check-unique-name":
          logger.debug(
            {
              appId: appData._id,
              name: data.name,
              appointmentReminderId: data.id,
            },
            "Checking unique name",
          );

          return await this.repository.checkUniqueName(
            appData._id,
            data.name,
            data.id,
          );

        case AppointmentRemindersAiGenerateActionType:
          return this.processAppointmentRemindersAiGenerateRequest(
            appData,
            data,
          );

        default: {
          logger.debug(
            { appId: appData._id },
            "Processing default request - setting up appointment reminders app",
          );

          const status: ConnectedAppStatusWithText<
            AppointmentRemindersAdminNamespace,
            AppointmentRemindersAdminKeys
          > = {
            status: "connected",
            statusText:
              "app_appointment-reminders_admin.statusText.successfully_set_up",
          };

          this.props.update({
            data,
            ...status,
          });

          logger.info(
            { appId: appData._id },
            "Successfully set up appointment reminders app",
          );

          return status;
        }
      }
    } catch (error: any) {
      logger.error(
        {
          appId: appData._id,
          actionType: type,
          error: error?.message || error?.toString(),
        },
        "Error processing appointment reminders request",
      );

      throw error;
    }
  }

  public async install(appData: ConnectedAppData): Promise<void> {
    const logger = this.loggerFactory("install");
    logger.debug(
      { appId: appData._id },
      "Installing appointment reminders app",
    );

    await this.repository.installAppointmentRemindersApp();

    logger.debug(
      { appId: appData._id },
      "Appointment reminders app installed successfully",
    );
  }

  public async unInstall(
    appData: ConnectedAppData,
  ): Promise<ConnectedAppUninstallResult> {
    const logger = this.loggerFactory("unInstall");
    logger.debug(
      { appId: appData._id },
      "Uninstalling appointment reminders app",
    );

    await this.repository.onUninstall(appData._id);

    logger.info(
      { appId: appData._id },
      "Successfully uninstalled appointment reminders app",
    );

    return { success: true, code: "ok" };
  }

  public async processJob(
    appData: ConnectedAppData,
    jobData: AppJobRequest<AppointmentRemindersJobPayload>,
  ): Promise<void> {
    const logger = this.loggerFactory("processJob");
    logger.debug(
      { appId: appData._id, jobData },
      "Processing appointment reminders job",
    );

    await this.jobProcessor.processJob(appData, jobData);

    logger.info(
      { appId: appData._id, jobData },
      "Successfully processed appointment reminders job",
    );

    return;
  }

  public async onAppointmentCreated(
    appData: ConnectedAppData,
    appointment: Appointment,
    confirmed: boolean,
  ): Promise<void> {
    const logger = this.loggerFactory("onAppointmentCreated");
    logger.debug({ appId: appData._id, appointment }, "On appointment created");
    if (!confirmed) {
      logger.debug(
        { appId: appData._id, appointment },
        "Appointment is not confirmed, skipping on appointment created hook",
      );

      return;
    }

    await this.props.services.jobService.scheduleJob({
      type: "app",
      executeAt: "now",
      appId: appData._id,
      payload: {
        type: "update-appointment",
        appointmentId: appointment._id,
      } satisfies AppointmentRemindersJobPayload,
    });
  }

  public async onAppointmentUpdated(
    appData: ConnectedAppData,
    appointment: Appointment,
  ): Promise<void> {
    const logger = this.loggerFactory("onAppointmentStatusChanged");
    logger.debug({ appId: appData._id, appointment }, "On appointment updated");

    await this.props.services.jobService.scheduleJob({
      type: "app",
      executeAt: "now",
      appId: appData._id,
      payload: {
        type: "update-appointment",
        appointmentId: appointment._id,
      } satisfies AppointmentRemindersJobPayload,
    });

    logger.info(
      { appId: appData._id, appointment },
      "Successfully scheduled appointment reminders update appointment job",
    );
  }

  public async getCommunicationTemplates(): Promise<TemplateTemplatesList> {
    return AppointmentRemindersTemplates;
  }

  private async createAppointmentReminder(
    appData: ConnectedAppData,
    updateModel: AppointmentReminderUpdateModel,
  ): Promise<AppointmentReminder> {
    const logger = this.loggerFactory("createAppointmentReminder");
    logger.debug(
      { appId: appData._id, updateModel },
      "Creating appointment reminder",
    );

    const appointmentReminder = await this.repository.createAppointmentReminder(
      appData._id,
      updateModel,
    );

    logger.debug(
      {
        appId: appData._id,
        appointmentReminderId: appointmentReminder._id,
      },
      "Successfully created appointment reminder, scheduling update appointment reminder job",
    );

    await this.props.services.jobService.scheduleJob({
      type: "app",
      executeAt: "now",
      appId: appData._id,
      payload: {
        type: "update-appointment-reminder",
        appointmentReminderId: appointmentReminder._id,
      } satisfies AppointmentRemindersJobPayload,
    });

    logger.info(
      {
        appId: appData._id,
        appointmentReminderId: appointmentReminder._id,
      },
      "Successfully appointment update appointment reminder job",
    );

    return appointmentReminder;
  }

  private async updateAppointmentReminder(
    appData: ConnectedAppData,
    appointmentReminderId: string,
    updateModel: AppointmentReminderUpdateModel,
  ): Promise<void> {
    const logger = this.loggerFactory("updateAppointmentReminder");
    logger.debug(
      { appId: appData._id, appointmentReminderId },
      "Updating appointment reminder",
    );

    await this.repository.updateAppointmentReminder(
      appData._id,
      appointmentReminderId,
      updateModel,
    );

    logger.debug(
      { appId: appData._id, appointmentReminderId },
      "Successfully updated appointment reminder, scheduling update appointment reminder job",
    );

    await this.props.services.jobService.scheduleJob({
      type: "app",
      executeAt: "now",
      appId: appData._id,
      payload: {
        type: "update-appointment-reminder",
        appointmentReminderId,
      } satisfies AppointmentRemindersJobPayload,
    });

    logger.info(
      { appId: appData._id, appointmentReminderId },
      "Successfully appointment update appointment reminder job",
    );
  }

  private async deleteAppointmentReminders(
    appData: ConnectedAppData,
    appointmentReminderIds: string[],
  ): Promise<void> {
    const logger = this.loggerFactory("deleteAppointmentReminders");
    logger.debug(
      { appId: appData._id, appointmentReminderIds },
      "Deleting appointment reminders",
    );

    await this.repository.deleteAppointmentReminders(
      appData._id,
      appointmentReminderIds,
    );

    logger.info(
      { appId: appData._id, appointmentReminderIds },
      "Successfully deleted appointment reminders, deleting appointment reminder jobs",
    );

    await this.props.services.jobService.scheduleJob({
      type: "app",
      appId: appData._id,
      executeAt: "now",
      payload: {
        type: "delete-appointment-reminders",
        appointmentReminderIds,
      } satisfies AppointmentRemindersJobPayload,
    });

    logger.info(
      { appId: appData._id, appointmentReminderIds },
      "Successfully deleted appointment reminder jobs",
    );
  }

  public async listAITools(
    _appData: ConnectedAppData,
  ): Promise<AppAIToolDefinition[]> {
    return APPOINTMENT_REMINDERS_AI_TOOL_DEFINITIONS;
  }

  public async executeAITool(
    appData: ConnectedAppData,
    name: string,
    args: Record<string, unknown>,
  ): Promise<unknown> {
    return executeAppointmentRemindersAiTool(name, args, {
      appData,
      getReminders: (data, query) =>
        this.repository.getAppointmentReminders(data._id, query),
      getReminder: (data, id) =>
        this.repository.getAppointmentReminder(data._id, id),
    });
  }

  public async listAgents(
    _appData: ConnectedAppData,
  ): Promise<AIAgentDescriptor[]> {
    return [
      {
        id: "create-reminder",
        label: "Create or update appointment reminder",
        description: [
          "Draft and save a reminder or follow-up (name, timing, channels).",
          "Omit id to create. Pass id to rewrite an existing reminder.",
          "For a small field change prefer propose_update_appointment_reminder.",
          "Do not invent template ids. Omit them to keep the built-in message.",
          "Returns an edit link after save.",
        ].join(" "),
        auth: {
          requiredPermission: { resource: "app", action: "useCompany" },
        },
        inputSchema: {
          type: "object",
          properties: {
            brief: { type: "string" },
            id: {
              type: "string",
              description: "Existing reminder id to update. Omit to create.",
            },
            name: { type: "string" },
          },
          required: ["brief"],
        },
      },
    ];
  }

  public async runAgent(
    appData: ConnectedAppData,
    agentId: string,
    input: Record<string, unknown>,
    ctx?: AIAgentRunContext,
  ): Promise<AIAgentRunResult> {
    if (agentId !== "create-reminder") {
      return {
        status: "error",
        message: `Unknown appointment reminders agent: ${agentId}`,
      };
    }

    const brief = typeof input.brief === "string" ? input.brief.trim() : "";
    if (!brief) return { status: "error", message: "brief is required" };

    const existingId = typeof input.id === "string" ? input.id.trim() : "";
    const nameHint = typeof input.name === "string" ? input.name.trim() : "";
    const signal = ctx?.signal ?? new AbortController().signal;
    const emit =
      ctx?.onEvent ??
      ((_event: string, _data: unknown) => {
        /* no-op */
      });

    try {
      const existing = existingId
        ? await this.repository.getAppointmentReminder(appData._id, existingId)
        : null;

      if (existingId && !existing) {
        return {
          status: "error",
          message: `Appointment reminder not found: ${existingId}`,
        };
      }

      const draft: AppointmentReminderAiDraftContext = existing
        ? {
            name: nameHint || existing.name,
            type: existing.type,
            weeks: "weeks" in existing ? existing.weeks : undefined,
            days: "days" in existing ? existing.days : undefined,
            hours: "hours" in existing ? existing.hours : undefined,
            minutes: "minutes" in existing ? existing.minutes : undefined,
            time: "time" in existing ? existing.time : undefined,
            appointmentCount: existing.appointmentCount,
            emailEnabled: existing.emailEnabled,
            textEnabled: existing.textEnabled,
            emailTemplateId: existing.emailTemplateId,
            textTemplateId: existing.textTemplateId,
          }
        : {
            ...(nameHint ? { name: nameHint } : {}),
            emailEnabled: true,
            textEnabled: false,
            appointmentCount: { type: "none" },
          };

      const generate = await runAppointmentReminderAiGenerate({
        appData,
        services: this.props.services,
        actionId: existing ? "custom_instruction" : "generate_reminder",
        instruction: brief,
        draft,
        reminderId: existing?._id,
        language: ctx?.language,
        signal,
        emit,
      });

      if (generate.status === "waiting_for_user") {
        return {
          status: "waiting_for_user",
          askUser: generate.askUser,
          text: generate.text,
        };
      }

      const validated = validateMergedAppointmentReminder(
        draft,
        generate.proposal,
      );

      if (!validated.ok) {
        return { status: "error", message: validated.issues };
      }

      const uniqueName = await this.ensureUniqueReminderName(
        appData._id,
        validated.reminder.name,
        existing?._id,
      );

      if (!uniqueName) {
        return {
          status: "error",
          message: `Reminder name is already used: ${validated.reminder.name}`,
        };
      }

      const reminder = { ...validated.reminder, name: uniqueName };

      if (existing) {
        await this.updateAppointmentReminder(appData, existing._id, reminder);

        return {
          status: "completed",
          id: existing._id,
          title: uniqueName,
          editHref: `/dashboard/communications/appointment-reminders/edit?id=${existing._id}`,
          summary: generate.proposal.summary,
        };
      }

      const created = await this.createAppointmentReminder(appData, reminder);

      return {
        status: "completed",
        id: created._id,
        title: created.name,
        editHref: `/dashboard/communications/appointment-reminders/edit?id=${created._id}`,
        summary: generate.proposal.summary,
      };
    } catch (error) {
      return {
        status: "error",
        message:
          error instanceof Error
            ? error.message
            : "Failed to save appointment reminder",
      };
    }
  }

  private async processAppointmentRemindersAiGenerateRequest(
    appData: ConnectedAppData,
    data: AppointmentRemindersAiGenerateAction,
  ) {
    const logger = this.loggerFactory(
      "processAppointmentRemindersAiGenerateRequest",
    );

    const rate = checkRateLimit({
      key: `appointment-reminders-ai:${appData.organizationId}`,
      limit: Number(process.env.AI_RATE_LIMIT ?? 30),
      windowMs: Number(process.env.AI_RATE_WINDOW_MS ?? 60_000),
    });

    if (!rate.allowed) {
      throw new ConnectedAppRequestError(
        "appointment_reminders_ai_rate_limited",
        { resetAt: rate.resetAt },
        429,
        "Appointment reminders AI rate limit exceeded",
      );
    }

    const action = getAppointmentReminderAiAction(data.actionId);
    if (!action) {
      throw new ConnectedAppRequestError(
        "appointment_reminders_ai_unknown_action",
        { actionId: data.actionId },
        400,
        "Unknown appointment reminders AI action",
      );
    }

    const instruction =
      data.instruction?.trim() ||
      (action.id === "custom_instruction" ? "" : action.message);

    if (!instruction) {
      throw new ConnectedAppRequestError(
        "appointment_reminders_ai_instruction_required",
        {},
        400,
        "Instruction is required",
      );
    }

    let language = "en";
    try {
      language = await getLocale();
    } catch {
      language = "en";
    }

    return createAppProcessStream(async ({ emit, signal }) => {
      try {
        const result = await runAppointmentReminderAiGenerate({
          appData,
          services: this.props.services,
          actionId: action.id,
          instruction,
          reminderId: data.reminderId,
          language,
          draft: {
            name: data.name,
            type: data.timingType,
            weeks: data.weeks,
            days: data.days,
            hours: data.hours,
            minutes: data.minutes,
            time: data.time,
            appointmentCount: data.appointmentCount,
            emailEnabled: data.emailEnabled,
            textEnabled: data.textEnabled,
            emailTemplateId: data.emailTemplateId,
            textTemplateId: data.textTemplateId,
          },
          signal,
          emit,
        });

        logger.debug(
          {
            appId: appData._id,
            actionId: data.actionId,
            status: result.status,
          },
          "Appointment reminders AI generate finished",
        );

        return result;
      } catch (error: any) {
        if (
          (error instanceof DOMException && error.name === "AbortError") ||
          (error instanceof Error && error.name === "AbortError") ||
          signal.aborted
        ) {
          throw error;
        }

        if (error instanceof ConnectedAppRequestError) throw error;

        throw new ConnectedAppRequestError(
          "appointment_reminders_ai_generate_failed",
          {},
          500,
          error?.message || "Failed to generate appointment reminder",
        );
      }
    });
  }

  private async ensureUniqueReminderName(
    appId: string,
    name: string,
    id?: string,
  ): Promise<string | null> {
    const base = name.trim().slice(0, 256) || "Reminder";
    if (await this.repository.checkUniqueName(appId, base, id)) return base;

    const suffix = ` ${Date.now().toString(36)}`;
    const next = `${base.slice(0, Math.max(2, 256 - suffix.length))}${suffix}`;
    if (await this.repository.checkUniqueName(appId, next, id)) return next;

    return null;
  }
}
