import { getLoggerFactory, LoggerFactory } from "@hacado/logger";
import {
  ApiRequest,
  ApiResponse,
  AppAIToolDefinition,
  CommandSearchInput,
  ConnectedAppData,
  ConnectedAppRequestError,
  ConnectedAppStatusWithText,
  ConnectedAppUninstallResult,
  DashboardNotification,
  DemoArguments,
  IAIToolsProvider,
  ICommandSearchProvider,
  ICommunicationTemplatesProvider,
  IConnectedApp,
  IConnectedAppProps,
  IDashboardNotifierApp,
  IDemoArgumentsProvider,
  IEventSubscriber,
} from "@hacado/types/apps";
import type { IAvoInsightProvider } from "@hacado/types/avo-insights";
import {
  Appointment,
  BOOKING_TRACKING_STEP_EVENT_TYPE,
  BookingTrackingEventData,
  effectiveAddonDuration,
  isAddonAvailableForMember,
} from "@hacado/types/booking";
import {
  CUSTOMER_SESSION_COOKIE,
  readCookieValue,
} from "@hacado/types/customer-auth";
import type { EventSource } from "@hacado/types/events";
import { EventEnvelope } from "@hacado/types/events";
import { TemplateTemplatesList } from "@hacado/types/templates";
import { SessionUser } from "@hacado/types/users";
import { dispatchAppointmentEventPayload } from "@hacado/utils/appointment-event-dispatch";
import { gateMemberIds } from "@hacado/utils/gate-member-ids";
import { hasPermission } from "@hacado/utils/permissions";
import {
  CreateWaitlistEntryAction,
  CreateWaitlistEntryActionType,
  DismissWaitlistEntriesAction,
  DismissWaitlistEntriesActionType,
  GetWaitlistEntriesAction,
  GetWaitlistEntriesActionType,
  GetWaitlistEntryAction,
  GetWaitlistEntryActionType,
  GetWaitlistSmsTextActionType,
  GetWaitlistSuggestedSlotsAction,
  GetWaitlistSuggestedSlotsActionType,
  RequestAction,
  requestActionSchema,
  SetConfigurationAction,
  SetConfigurationActionType,
  WaitlistConfiguration,
  waitlistConfigurationSchema,
  WaitlistEntry,
  WaitlistOfferPrefill,
  WaitlistRequest,
  waitlistRequestSchema,
} from "../models";
import { waitlistInsightDetectors } from "./insights";

import {
  executeWaitlistAiTool,
  WAITLIST_AI_TOOL_DEFINITIONS,
} from "../ai/tools";
import {
  CUSTOMER_WAITLIST_TEXT_MESSAGE_SCOPE,
  CustomerWaitlistTextOffer,
  emptyCustomerWaitlistTextOffer,
  ICustomerWaitlistTextMessage,
} from "../customer-waitlist-text";
import { demoWaitlistEntry } from "../demo-arguments";
import { suggestSlotsForWaitlistEntries } from "../suggested-slot";
import { WaitlistTemplates } from "../templates";
import {
  WaitlistAdminAllKeys,
  WaitlistAdminKeys,
  WaitlistAdminNamespace,
} from "../translations/types";
import { verifyWaitlistOfferToken } from "../waitlist-offer-token";
import {
  WAITLIST_COLLECTION_NAME,
  WaitlistRepositoryService,
} from "./repository-service";

export class WaitlistConnectedApp
  implements
    IConnectedApp,
    IEventSubscriber,
    IDashboardNotifierApp,
    IDemoArgumentsProvider,
    ICommunicationTemplatesProvider,
    ICommandSearchProvider,
    IAIToolsProvider,
    IAvoInsightProvider
{
  public getInsightDetectors(app: ConnectedAppData) {
    return waitlistInsightDetectors(app);
  }

  protected readonly loggerFactory: LoggerFactory;

  public constructor(protected readonly props: IConnectedAppProps) {
    this.loggerFactory = getLoggerFactory(
      "WaitlistConnectedApp",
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
    });
  }

  public getRequiredPermissionForProcess(
    _appData: ConnectedAppData,
    request: unknown,
  ) {
    const type =
      request && typeof request === "object" && "type" in request
        ? request.type
        : undefined;

    if (type === SetConfigurationActionType) {
      return { resource: "settings", action: "update" } as const;
    }

    if (type === DismissWaitlistEntriesActionType) {
      return { resource: "appointment", action: "update" } as const;
    }

    if (type === CreateWaitlistEntryActionType) {
      return { resource: "appointment", action: "create" } as const;
    }

    if (
      [
        GetWaitlistSuggestedSlotsActionType,
        GetWaitlistEntryActionType,
        GetWaitlistEntriesActionType,
        GetWaitlistSmsTextActionType,
      ].some((action) => action === type)
    ) {
      return { resource: "appointment", action: "read" } as const;
    }

    return { resource: "app", action: "useCompany" } as const;
  }

  public async processRequest(
    appData: ConnectedAppData,
    request: RequestAction,
    httpRequest?: ApiRequest,
    user?: SessionUser,
  ): Promise<any> {
    void httpRequest;
    const logger = this.loggerFactory("processRequest");
    logger.debug(
      { appId: appData._id },
      "Processing waitlist notification request",
    );

    if (!user?.memberId) {
      throw new ConnectedAppRequestError(
        "invalid_waitlist_request",
        { request },
        400,
        "Missing user context",
      );
    }

    const memberId = user.memberId;
    const { data, success, error } = requestActionSchema.safeParse(request);
    if (!success) {
      logger.error({ error }, "Invalid waitlist request");
      throw new ConnectedAppRequestError(
        "invalid_waitlist_request",
        { request },
        400,
        error.message,
      );
    }

    switch (data.type) {
      case GetWaitlistSuggestedSlotsActionType:
        return this.processGetWaitlistSuggestedSlotsRequest(
          appData,
          data,
          user,
        );
      case GetWaitlistEntryActionType:
        return this.processGetWaitlistEntryRequest(appData, data);
      case GetWaitlistEntriesActionType:
        return this.processGetWaitlistEntriesRequest(appData, data, user);
      case DismissWaitlistEntriesActionType:
        return this.processDismissWaitlistEntriesRequest(
          appData,
          data,
          memberId,
        );
      case SetConfigurationActionType:
        return this.processSetConfigurationRequest(
          appData,
          data.configuration,
          user,
        );
      case CreateWaitlistEntryActionType:
        return this.processCreateWaitlistEntryActionRequest(
          appData,
          data,
          memberId,
        );
      case GetWaitlistSmsTextActionType:
        return this.getCustomerWaitlistTextOffer();
    }
  }

  public async getCustomerWaitlistTextOffer(): Promise<CustomerWaitlistTextOffer> {
    const logger = this.loggerFactory("getCustomerWaitlistTextOffer");
    const offer = emptyCustomerWaitlistTextOffer();
    if (
      !(await this.props.services.textMessageConfigurationService.isEnabled())
    ) {
      logger.debug(
        "Text message configuration is not enabled, returning empty offer",
      );

      return offer;
    }

    try {
      const apps =
        await this.props.services.connectedAppsService.getAppsByScope(
          CUSTOMER_WAITLIST_TEXT_MESSAGE_SCOPE,
        );

      for (const connected of apps) {
        if (connected.status !== "connected") continue;

        try {
          const { service, app } =
            await this.props.services.connectedAppsService.getAppService<ICustomerWaitlistTextMessage>(
              connected._id,
            );

          const part = await service.getCustomerWaitlistTextOffer(app);
          offer.notifications ||= part.notifications;
          offer.openSlot ||= part.openSlot;
          offer.other ||= part.other;

          logger.debug(
            { appId: connected._id, offer },
            "Waitlist text offer loaded successfully",
          );
        } catch (error: any) {
          logger.error(
            {
              appId: connected._id,
              error: error?.message || error?.toString(),
            },
            "Failed to read waitlist text offer",
          );
        }
      }
    } catch (error: any) {
      logger.error(
        { error: error?.message || error?.toString() },
        "Failed to load waitlist text apps",
      );
    }

    return offer;
  }

  public async install(appData: ConnectedAppData): Promise<void> {
    const logger = this.loggerFactory("install");
    logger.debug({ appId: appData._id }, "Installing waitlist app");

    const repositoryService = this.getRepositoryService(
      appData._id,
      appData.organizationId,
    );

    await repositoryService.installWaitlistApp();

    await this.props.update({
      data: {
        notifyMemberOnNewEntry: true,
        notifyCoordinatorsOnNewEntry: false,
      } satisfies WaitlistConfiguration,
    });

    logger.debug({ appId: appData._id }, "Waitlist app installed successfully");
  }

  public async unInstall(
    appData: ConnectedAppData,
  ): Promise<ConnectedAppUninstallResult> {
    const logger = this.loggerFactory("unInstall");
    logger.debug({ appId: appData._id }, "Uninstalling follow-ups app");

    try {
      const db = await this.props.getDbConnection();
      const collection = db.collection<WaitlistEntry>(WAITLIST_COLLECTION_NAME);
      await collection.deleteMany({
        appId: appData._id,
        organizationId: this.props.organizationId,
      });

      const count = await collection.countDocuments({});
      if (count === 0) {
        await db.dropCollection(WAITLIST_COLLECTION_NAME);
      }

      logger.info(
        { appId: appData._id },
        "Successfully uninstalled waitlist app",
      );

      return { success: true, code: "ok" };
    } catch (error: any) {
      logger.error(
        { appId: appData._id, error: error?.message || error?.toString() },
        "Error uninstalling waitlist app",
      );

      throw error;
    }
  }

  public async processAppCall(
    appData: ConnectedAppData,
    slug: string[],
    request: ApiRequest,
  ): Promise<ApiResponse> {
    if (
      slug.length === 1 &&
      slug[0] === "waitlist" &&
      request.method.toUpperCase() === "POST"
    ) {
      return this.processCreateWaitlistEntryRequest(appData, request);
    }

    const action = slug.join("/");
    if (
      request.method.toUpperCase() === "GET" &&
      action === "customer-waitlist-entries"
    ) {
      return this.getCustomerWaitlistEntries(appData, request);
    }

    if (
      request.method.toUpperCase() === "POST" &&
      action === "dismiss-customer-waitlist-entry"
    ) {
      return this.dismissCustomerWaitlistEntry(appData, request);
    }

    if (request.method.toUpperCase() === "GET" && action === "waitlist-offer") {
      return this.getWaitlistOfferPrefill(appData, request);
    }

    if (request.method.toUpperCase() === "GET" && action === "sms-text") {
      return Response.json(await this.getCustomerWaitlistTextOffer());
    }

    return Response.json(
      { success: false, error: "Unknown request" },
      { status: 404 },
    );
  }

  public async onAppointmentCreated(
    appData: ConnectedAppData,
    appointment: Appointment,
    confirmed: boolean,
  ): Promise<void> {
    const logger = this.loggerFactory("onAppointmentCreated");
    const waitlistId = this.resolveWaitlistIdFromAppointmentData(
      appointment.data,
    );

    if (!waitlistId) {
      logger.debug(
        { appId: appData._id },
        "Waitlist ID not found in appointment data, skipping appointment created hook",
      );

      return;
    }

    logger.debug(
      {
        appId: appData._id,
        appointmentId: appointment._id,
        waitlistId,
      },
      "Appointment created from waitlist, dismissing waitlist entry",
    );

    const repositoryService = this.getRepositoryService(
      appData._id,
      appData.organizationId,
    );

    const result = await repositoryService.getWaitlistEntry(waitlistId);
    if (!result) {
      logger.debug(
        { appId: appData._id, waitlistId },
        "Waitlist entry not found, skipping appointment created hook",
      );

      return;
    }

    logger.debug(
      { appId: appData._id, waitlistId },
      "Waitlist entry found, dismissing waitlist entry",
    );

    await repositoryService.dismissWaitlistEntry(result._id, {
      actor: "system",
    });

    logger.debug(
      { appId: appData._id, waitlistId },
      "Waitlist entry dismissed",
    );
  }

  public async getInitialNotifications(
    appData: ConnectedAppData,
    _memberId: string,
    date?: Date,
  ): Promise<DashboardNotification[]> {
    const logger = this.loggerFactory("getNotifications");
    logger.debug({ date }, "Getting waitlist notifications");

    const repositoryService = this.getRepositoryService(
      appData._id,
      appData.organizationId,
    );

    const result = await repositoryService.getWaitlistEntriesCount(date);

    logger.debug({ result }, "Waitlist entries count retrieved");

    return [
      {
        type: "waitlist-entries",
        badges: [
          {
            key: "waitlist_entries",
            count: result.totalCount,
          },
        ],
        toast:
          result.newCount > 0
            ? {
                type: "info",
                title: {
                  key: "app_waitlist_admin.notifications.newEntries" satisfies WaitlistAdminAllKeys,
                },
                message: {
                  key: "app_waitlist_admin.notifications.message" satisfies WaitlistAdminAllKeys,
                  args: {
                    count: result.newCount,
                  },
                },
                action: {
                  label: {
                    key: "app_waitlist_admin.notifications.viewWaitlist" satisfies WaitlistAdminAllKeys,
                  },
                  href: `/dashboard?activeTab=waitlist&key=${Date.now()}`,
                },
              }
            : undefined,
      },
    ];
  }

  public async getDemoArguments(): Promise<DemoArguments> {
    return {
      waitlistEntry: demoWaitlistEntry,
    };
  }

  public async getCommunicationTemplates(): Promise<TemplateTemplatesList> {
    return WaitlistTemplates;
  }

  public async searchCommand(
    appData: ConnectedAppData,
    input: CommandSearchInput,
  ) {
    if (!hasPermission(input.user, "appointment", "read")) return [];
    if (input.type && input.type !== "waitlist") return [];

    const repository = this.getRepositoryService(
      appData._id,
      appData.organizationId,
    );

    const entries = await repository.getWaitlistEntries({
      search: input.query,
      limit: input.limit,
      offset: 0,
    });

    if (entries.items.length === 0) return [];

    return [
      {
        id: `${appData._id}:waitlist`,
        labelKey: "app_waitlist_admin.app.pages.main.title",
        listHref: `/dashboard/waitlist?search=${encodeURIComponent(input.query)}`,
        items: entries.items.map((entry) => ({
          id: entry._id,
          title: entry.name,
          subtitle: waitlistSubtitle(entry.service?.name, entry.email),
          href: `/dashboard/waitlist/appointment/new?id=${entry._id}`,
        })),
      },
    ];
  }

  protected getRepositoryService(appId: string, organizationId: string) {
    return new WaitlistRepositoryService(
      appId,
      organizationId,
      this.props.getDbConnection,
      this.props.services,
    );
  }

  private resolveWaitlistIdFromAppointmentData(
    data?: Record<string, any>,
  ): string | undefined {
    if (typeof data?.waitlistId === "string" && data.waitlistId) {
      return data.waitlistId;
    }

    if (typeof data?.waitlistToken === "string" && data.waitlistToken) {
      return verifyWaitlistOfferToken(data.waitlistToken)?.entryId;
    }

    return undefined;
  }

  private async getWaitlistOfferPrefill(
    appData: ConnectedAppData,
    request: Request,
  ): Promise<Response> {
    const token = new URL(request.url).searchParams.get("w");
    const decoded = token ? verifyWaitlistOfferToken(token) : null;
    if (!decoded) {
      return Response.json({ error: "invalid_token" }, { status: 400 });
    }

    const repositoryService = this.getRepositoryService(
      appData._id,
      appData.organizationId,
    );

    const entry = await repositoryService.getWaitlistEntry(decoded.entryId);
    if (!entry || entry.status !== "active") {
      return Response.json({ error: "not_found" }, { status: 404 });
    }

    const duration = entry.duration ?? entry.service?.duration;
    if (!duration) {
      return Response.json({ error: "not_found" }, { status: 404 });
    }

    const body: WaitlistOfferPrefill = {
      optionId: entry.optionId,
      addonsIds: entry.addonsIds,
      memberId: entry.memberId,
      dateTime: decoded.slot.toISOString(),
      duration,
      fields: {
        name: entry.name,
        email: entry.email,
        phone: entry.phone ?? "",
      },
    };

    return Response.json(body);
  }

  private async authorizeCustomerSession(
    appData: ConnectedAppData,
    request: Request,
  ): Promise<Response | { customerId: string }> {
    const sessionToken = readCookieValue(
      request.headers.get("cookie"),
      CUSTOMER_SESSION_COOKIE,
    );

    const session =
      await this.props.services.customerAuthService.authorizeSession(
        sessionToken,
      );

    if (!session || session.organizationId !== appData.organizationId) {
      return Response.json(
        { success: false, error: "unauthorized" },
        { status: 401 },
      );
    }

    return { customerId: session.customerId };
  }

  private toCustomerWaitlistItem(entry: {
    _id: string;
    service?: { name?: string };
    member?: { name?: string };
    asSoonAsPossible: boolean;
    dates?: { date: string; time: string[] }[];
    duration?: number;
    createdAt: Date;
  }) {
    return {
      _id: entry._id,
      optionName: entry.service?.name ?? "",
      memberName: entry.member?.name ?? "",
      asSoonAsPossible: entry.asSoonAsPossible,
      dates: entry.dates,
      duration: entry.duration,
      createdAt: entry.createdAt,
    };
  }

  private async getCustomerWaitlistEntries(
    appData: ConnectedAppData,
    request: Request,
  ): Promise<Response> {
    const auth = await this.authorizeCustomerSession(appData, request);
    if (auth instanceof Response) {
      return auth;
    }

    const repositoryService = this.getRepositoryService(
      appData._id,
      appData.organizationId,
    );

    const result = await repositoryService.getWaitlistEntries({
      customerId: auth.customerId,
      status: ["active"],
    });

    return Response.json({
      items: result.items.map((entry) => this.toCustomerWaitlistItem(entry)),
    });
  }

  private async dismissCustomerWaitlistEntry(
    appData: ConnectedAppData,
    request: Request,
  ): Promise<Response> {
    const auth = await this.authorizeCustomerSession(appData, request);
    if (auth instanceof Response) {
      return auth;
    }

    const body = (await request.json().catch(() => ({}))) as {
      id?: string;
      all?: boolean;
    };

    const repositoryService = this.getRepositoryService(
      appData._id,
      appData.organizationId,
    );

    if (body.all) {
      const result = await repositoryService.getWaitlistEntries({
        customerId: auth.customerId,
        status: ["active"],
      });

      const ids = result.items.map((entry) => entry._id);
      if (ids.length > 0) {
        await repositoryService.dismissWaitlistEntries(ids, {
          actor: "customer",
          actorId: auth.customerId,
        });
      }

      return Response.json({ success: true });
    }

    if (!body.id) {
      return Response.json(
        { success: false, error: "id_required" },
        { status: 400 },
      );
    }

    const entry = await repositoryService.getWaitlistEntry(body.id);
    if (!entry || entry.customerId !== auth.customerId) {
      return Response.json(
        { success: false, error: "not_found" },
        { status: 404 },
      );
    }

    if (entry.status === "active") {
      await repositoryService.dismissWaitlistEntry(entry._id, {
        actor: "customer",
        actorId: auth.customerId,
      });
    }

    return Response.json({ success: true });
  }

  private async resolveDefaultMemberId(): Promise<string> {
    const owner = await this.props.services.teamService.getOwnerMember();
    return owner._id;
  }

  private async processCreateWaitlistEntryRequest(
    appData: ConnectedAppData,
    request: ApiRequest,
  ): Promise<ApiResponse> {
    const logger = this.loggerFactory("processCreateWaitlistEntryRequest");
    const requestParsed = await request.json();

    if (!requestParsed?.memberId) {
      requestParsed.memberId = await this.resolveDefaultMemberId();
    }

    const { data, success, error } =
      waitlistRequestSchema.safeParse(requestParsed);

    if (!success) {
      logger.error({ error }, "Invalid waitlist request");
      return Response.json({ success: false, error }, { status: 400 });
    }

    const forwardedFor = request.headers.get("x-forwarded-for");
    if (typeof data.smsConsent === "boolean") {
      await this.props.services.smsConsentService.recordCustomerSmsConsent({
        phone: data.phone,
        consented: data.smsConsent,
        source: "web_form",
        ip: forwardedFor?.split(",")[0]?.trim() || undefined,
      });
    }

    logger.debug({ data }, "Creating waitlist entry");

    const options =
      await this.props.services.bookingService.getAppointmentOptions();

    const option = options.options.find((o) => o._id === data.optionId);
    if (!option) {
      logger.error({ data }, "Option not found");
      return Response.json(
        { success: false, error: "Option not found", code: "option_not_found" },
        { status: 400 },
      );
    }

    if (
      data.addonsIds?.length &&
      !data.addonsIds.every((id) => option.addons?.some((a) => a._id === id))
    ) {
      logger.error({ data }, "Addons not found");
      return Response.json(
        { success: false, error: "Addons not found", code: "addons_not_found" },
        { status: 400 },
      );
    }

    try {
      const result = await this.createWaitlistEntry(appData, data, request);

      // Track booking conversion to waitlist if sessionId is available
      const sessionId = request.headers.get("x-session-id");
      if (sessionId) {
        try {
          const eventData: BookingTrackingEventData = {
            sessionId,
            step: "BOOKING_CONVERTED",
            metadata: {
              convertedTo: "waitlist",
              convertedId: result._id,
              convertedAppName: "waitlist",
              customerId: result.customer._id,
              customerEmail: result.customer.email,
              customerName: result.customer.name,
              serviceId: data.optionId,
              duration: data.duration,
            },
          };

          await this.props.services.eventService.emit(
            BOOKING_TRACKING_STEP_EVENT_TYPE,
            eventData,
            {
              actor: "customer",
              actorId: result.customer._id,
            },
          );

          logger.debug(
            { sessionId, waitlistEntryId: result._id },
            "Booking conversion to waitlist tracked",
          );
        } catch (trackingError) {
          // Don't fail waitlist creation if tracking fails
          logger.warn(
            { error: trackingError, sessionId },
            "Failed to track booking conversion to waitlist",
          );
        }
      }

      logger.debug({ result }, "Waitlist entry created");
      return Response.json(result, { status: 201 });
    } catch (error: any) {
      logger.error({ error }, "Error creating waitlist entry");
      return Response.json({ success: false, error }, { status: 500 });
    }
  }

  /**
   * @appApi
   * summary: Create a waitlist entry
   * action: CreateWaitlistEntryActionType
   * request: createWaitlistEntryActionSchema
   * response: WaitlistEntry
   */
  private async processCreateWaitlistEntryActionRequest(
    appData: ConnectedAppData,
    data: CreateWaitlistEntryAction,
    memberId: string,
  ): Promise<WaitlistEntry> {
    const logger = this.loggerFactory(
      "processCreateWaitlistEntryActionRequest",
    );

    logger.debug({ data }, "Creating waitlist entry");

    const repositoryService = this.getRepositoryService(
      appData._id,
      appData.organizationId,
    );

    const option = await this.props.services.catalogService.getService(
      data.entry.optionId,
    );

    if (!option) {
      logger.error({ optionId: data.entry.optionId }, "Option not found");
      throw new ConnectedAppRequestError(
        "option_not_found",
        { data },
        400,
        "Option not found",
      );
    }

    const addons = data.entry.addonsIds?.length
      ? await this.props.services.catalogService.getAddonsById(
          data.entry.addonsIds,
        )
      : undefined;

    if (
      data.entry.addonsIds?.length &&
      !data.entry.addonsIds.every((id) => addons?.some((a) => a._id === id))
    ) {
      logger.error({ addonsIds: data.entry.addonsIds }, "Addons not found");
      throw new ConnectedAppRequestError(
        "addons_not_found",
        { data },
        400,
        "Addons not found",
      );
    }

    const memberIdForAddons =
      data.entry.memberId ?? (await this.resolveDefaultMemberId());

    if (
      memberIdForAddons &&
      addons?.some(
        (addon) => !isAddonAvailableForMember(addon.staff, memberIdForAddons),
      )
    ) {
      logger.error(
        { memberId: memberIdForAddons, addonsIds: data.entry.addonsIds },
        "Addons unavailable for member",
      );

      throw new ConnectedAppRequestError(
        "addon_unavailable_for_member",
        { data },
        400,
        "One or more addons are not available for the selected member",
      );
    }

    const { customerId, smsConsent, ...waitlistRequestData } = data.entry;

    const customer =
      await this.props.services.customersService.getCustomer(customerId);

    if (!customer) {
      logger.error({ customerId }, "Customer not found");
      throw new ConnectedAppRequestError(
        "customer_not_found",
        { data },
        400,
        "Customer not found",
      );
    }

    if (smsConsent === true && customer.phone) {
      await this.props.services.smsConsentService.recordCustomerSmsConsent({
        phone: customer.phone,
        consented: true,
        source: "owner_attested",
      });
    }

    const duration = data.entry.duration
      ? data.entry.duration
      : (option.durationType === "fixed"
          ? option.duration
          : option.durationMin) +
        (addons?.reduce(
          (sum, addon) =>
            sum +
            (effectiveAddonDuration(
              addon.duration,
              addon.staff,
              memberIdForAddons,
            ) || 0),
          0,
        ) ?? 0);

    const waitlistRequest: WaitlistRequest = {
      ...waitlistRequestData,
      memberId: memberIdForAddons,
      duration,
      email: customer.email,
      name: customer.name,
      phone: customer.phone,
    };

    logger.debug({ waitlistRequest }, "Creating waitlist entry");
    const source: EventSource = { actor: "member", actorId: memberId };
    const result = await repositoryService.createWaitlistEntry(
      waitlistRequest,
      source,
    );

    logger.debug({ result }, "Waitlist entry created");
    return result;
  }

  private async createWaitlistEntry(
    appData: ConnectedAppData<WaitlistConfiguration>,
    entry: WaitlistRequest,
    request?: ApiRequest,
  ): Promise<WaitlistEntry> {
    const logger = this.loggerFactory("createWaitlistEntry");
    logger.debug({ entry }, "Creating waitlist entry");

    const repositoryService = this.getRepositoryService(
      appData._id,
      appData.organizationId,
    );

    const source = request
      ? await this.props.services.connectedAppsService.attachPublicEventContext(
          { actor: "customer" },
          request,
        )
      : ({ actor: "customer" } as const);

    const result = await repositoryService.createWaitlistEntry(entry, source);
    logger.debug({ result }, "Waitlist entry created");

    return result;
  }

  /**
   * @appApi
   * summary: Dismiss waitlist entries
   * action: DismissWaitlistEntriesActionType
   * request: dismissWaitlistEntriesActionSchema
   * response: "null"
   */
  private async processDismissWaitlistEntriesRequest(
    appData: ConnectedAppData,
    data: DismissWaitlistEntriesAction,
    memberId: string,
  ) {
    const logger = this.loggerFactory("processDismissWaitlistEntriesRequest");
    logger.debug(
      { appId: appData._id },
      "Processing dismiss waitlist entries request",
    );

    try {
      const repositoryService = this.getRepositoryService(
        appData._id,
        appData.organizationId,
      );

      const source: EventSource = { actor: "member", actorId: memberId };
      const result = await repositoryService.dismissWaitlistEntries(
        data.ids,
        source,
      );

      logger.debug(
        { appId: appData._id },
        "Successfully dismissed waitlist entries",
      );

      return result;
    } catch (error: any) {
      logger.error(
        { appId: appData._id, error },
        "Error dismissing waitlist entries",
      );

      throw error;
    }
  }

  /**
   * @appApi
   * summary: Get a waitlist entry
   * action: GetWaitlistEntryActionType
   * request: getWaitlistEntryActionSchema
   * response: WaitlistEntryResponse
   */
  private async processGetWaitlistEntryRequest(
    appData: ConnectedAppData,
    data: GetWaitlistEntryAction,
  ) {
    const logger = this.loggerFactory("processGetWaitlistEntryRequest");
    logger.debug(
      { appId: appData._id },
      "Processing get waitlist entry request",
    );

    try {
      const repositoryService = this.getRepositoryService(
        appData._id,
        appData.organizationId,
      );

      const result = await repositoryService.getWaitlistEntry(data.id);
      logger.debug(
        { appId: appData._id },
        "Successfully retrieved waitlist entry",
      );

      return result;
    } catch (error: any) {
      logger.error(
        { appId: appData._id, error },
        "Error retrieving waitlist entry",
      );

      throw error;
    }
  }

  private async processGetWaitlistSuggestedSlotsRequest(
    appData: ConnectedAppData,
    data: GetWaitlistSuggestedSlotsAction,
    user: SessionUser,
  ): Promise<Record<string, string[]>> {
    const logger = this.loggerFactory(
      "processGetWaitlistSuggestedSlotsRequest",
    );

    const context = { appId: appData._id, requestedCount: data.ids.length };
    logger.debug(context, "Processing get waitlist suggested slots request");

    try {
      const repositoryService = this.getRepositoryService(
        appData._id,
        appData.organizationId,
      );

      logger.debug({ context }, "Getting waitlist entries");
      const [{ items }, { timeZone }] = await Promise.all([
        repositoryService.getWaitlistEntries({
          ids: data.ids,
          status: ["active"],
          memberId: gateMemberIds(user, undefined),
          limit: data.ids.length,
        }),
        this.props.services.configurationService.getConfiguration("general"),
      ]);

      logger.debug({ context }, "Suggesting slots for waitlist entries");
      const suggestions = await suggestSlotsForWaitlistEntries(
        items,
        this.props.services.bookingService,
        timeZone,
      );

      logger.debug(
        { context, suggestionsLength: suggestions.size },
        "Creating result",
      );

      const result = Object.fromEntries(
        [...suggestions].map(([id, slots]) => [
          id,
          slots.map((slot) => slot.toISOString()),
        ]),
      );

      logger.debug(
        {
          ...context,
          eligibleCount: items.length,
          matchedEntryCount: suggestions.size,
          suggestedSlotCount: Object.values(result).reduce(
            (count, slots) => count + slots.length,
            0,
          ),
        },
        "Successfully retrieved waitlist suggested slots",
      );

      return result;
    } catch (error: unknown) {
      logger.error(
        { ...context, error },
        "Error retrieving waitlist suggested slots",
      );

      throw error;
    }
  }

  /**
   * @appApi
   * summary: List waitlist entries
   * action: GetWaitlistEntriesActionType
   * request: getWaitlistEntriesActionSchema
   * response: WaitlistEntryListResponse
   */
  private async processGetWaitlistEntriesRequest(
    appData: ConnectedAppData,
    data: GetWaitlistEntriesAction,
    user: SessionUser,
  ) {
    const logger = this.loggerFactory("processGetWaitlistEntriesRequest");
    logger.debug(
      { appId: appData._id },
      "Processing get waitlist entries request",
    );

    try {
      const repositoryService = this.getRepositoryService(
        appData._id,
        appData.organizationId,
      );

      const requestedMemberId = data.query.memberId;
      const memberId = gateMemberIds(
        user,
        requestedMemberId === undefined
          ? undefined
          : Array.isArray(requestedMemberId)
            ? requestedMemberId
            : [requestedMemberId],
      );

      const result = await repositoryService.getWaitlistEntries({
        ...data.query,
        memberId,
      });

      logger.debug(
        { appId: appData._id },
        "Successfully retrieved waitlist entries",
      );

      return result;
    } catch (error: any) {
      logger.error(
        { appId: appData._id, error },
        "Error retrieving waitlist entries",
      );

      throw error;
    }
  }

  private async processSetConfigurationRequest(
    appData: ConnectedAppData,
    data: SetConfigurationAction["configuration"],
    user: SessionUser,
  ): Promise<
    ConnectedAppStatusWithText<WaitlistAdminNamespace, WaitlistAdminKeys>
  > {
    const logger = this.loggerFactory("processSetConfigurationRequest");
    logger.debug(
      { appId: appData._id },
      "Processing set configuration request",
    );

    if (!hasPermission(user, "settings", "update")) {
      throw new ConnectedAppRequestError(
        "forbidden",
        { appId: appData._id },
        403,
        "Missing permission to update waitlist settings",
      );
    }

    try {
      // Validate configuration
      const validatedConfig = waitlistConfigurationSchema.parse(data);

      logger.debug(
        { appId: appData._id },
        "Configuration validated successfully",
      );

      const status: ConnectedAppStatusWithText<
        WaitlistAdminNamespace,
        WaitlistAdminKeys
      > = {
        status: "connected",
        statusText:
          "app_waitlist_admin.statusText.successfully_set_up" satisfies WaitlistAdminAllKeys,
      };

      this.props.update({
        data: validatedConfig,
        ...status,
      });

      logger.info(
        { appId: appData._id, status: status.status },
        "Successfully configured waitlist",
      );

      return status;
    } catch (error: any) {
      if (error instanceof ConnectedAppRequestError) {
        throw error;
      }

      logger.error(
        { appId: appData._id, error },
        "Error processing waitlist configuration",
      );

      this.props.update({
        status: "failed",
        statusText:
          "app_waitlist_admin.statusText.error_processing_configuration" satisfies WaitlistAdminAllKeys,
      });

      throw error;
    }
  }

  public async listAITools(
    _appData: ConnectedAppData,
  ): Promise<AppAIToolDefinition[]> {
    return WAITLIST_AI_TOOL_DEFINITIONS;
  }

  public async executeAITool(
    appData: ConnectedAppData,
    name: string,
    args: Record<string, unknown>,
  ): Promise<unknown> {
    const repositoryService = this.getRepositoryService(
      appData._id,
      appData.organizationId,
    );

    return executeWaitlistAiTool(name, args, {
      appData,
      repositoryService,
    });
  }
}

function waitlistSubtitle(...parts: Array<string | null | undefined>) {
  const value = parts
    .map((part) => part?.trim())
    .filter((part): part is string => Boolean(part))
    .join(" · ");

  return value || undefined;
}
