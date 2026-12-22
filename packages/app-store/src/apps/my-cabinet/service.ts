import { getI18nAsync } from "@hacado/i18n/server";
import { getLoggerFactory, LoggerFactory } from "@hacado/logger";
import {
  ApiRequest,
  ApiResponse,
  ConnectedAppData,
  ConnectedAppRequestError,
  ConnectedAppStatusWithText,
  IConnectedApp,
  IConnectedAppProps,
  IPublicPageProvider,
  PublicPageChrome,
  PublicPageChromeContext,
  PublicPageClaim,
} from "@hacado/types/apps";
import { Appointment } from "@hacado/types/booking";
import {
  CUSTOMER_SESSION_COOKIE,
  readCookieValue,
} from "@hacado/types/customer-auth";
import { resolvePageHeaderPosition } from "@hacado/types/pages";
import { WAITLIST_APP_NAME } from "../waitlist/const";
import {
  isMyCabinetPublicPageEnabled,
  MyCabinetSettings,
  myCabinetSettingsSchema,
} from "./models";
import {
  MyCabinetAdminAllKeys,
  MyCabinetAdminKeys,
  MyCabinetAdminNamespace,
  MyCabinetPublicKeys,
  MyCabinetPublicNamespace,
  myCabinetPublicNamespace,
} from "./translations/types";

export class MyCabinetConnectedApp
  implements IConnectedApp, IPublicPageProvider
{
  protected readonly loggerFactory: LoggerFactory;

  constructor(private readonly props: IConnectedAppProps) {
    this.loggerFactory = getLoggerFactory(
      "MyCabinetConnectedApp",
      props.organizationId,
    );
  }

  public async getPublicPageClaims(
    appData: ConnectedAppData,
  ): Promise<PublicPageClaim[]> {
    const settings = (appData.data ?? {}) as MyCabinetSettings;
    if (!isMyCabinetPublicPageEnabled(settings)) {
      return [];
    }

    return [{ slug: "my-cabinet", noIndex: true }];
  }

  public async getPublicPageChrome(
    appData: ConnectedAppData,
    _ctx: PublicPageChromeContext,
  ): Promise<PublicPageChrome | undefined> {
    const settings = (appData.data ?? {}) as MyCabinetSettings;
    if (!isMyCabinetPublicPageEnabled(settings)) {
      return undefined;
    }

    const { language } =
      await this.props.services.configurationService.getConfiguration("brand");

    const t = await getI18nAsync<MyCabinetPublicNamespace, MyCabinetPublicKeys>(
      {
        locale: language,
        namespace: myCabinetPublicNamespace,
      },
    );

    return {
      headerId: settings.headerId,
      footerId: settings.footerId,
      title: t("page.title"),
    };
  }

  /**
   * @appApi
   * summary: Update configuration
   * route: configuration
   * method: put
   * request: myCabinetSettingsSchema
   * response: ConnectedAppStatusWithText
   */
  private async configure(
    appData: ConnectedAppData,
    request: MyCabinetSettings,
  ): Promise<
    ConnectedAppStatusWithText<MyCabinetAdminNamespace, MyCabinetAdminKeys>
  > {
    const logger = this.loggerFactory("admin");
    logger.debug({ appId: appData._id }, "Processing My Cabinet setup");

    const { data, success, error } = myCabinetSettingsSchema.safeParse(request);
    if (!success) {
      logger.error({ error }, "Invalid My Cabinet settings");
      throw new ConnectedAppRequestError(
        "invalid_request",
        { request, error },
        400,
        error.message,
      );
    }

    try {
      const status: ConnectedAppStatusWithText<
        MyCabinetAdminNamespace,
        MyCabinetAdminKeys
      > = {
        status: "connected",
        statusText:
          "app_my-cabinet_admin.statusText.successfully_set_up" satisfies MyCabinetAdminAllKeys,
      };

      await this.props.update({
        data,
        ...status,
      });

      logger.info({ appId: appData._id }, "My Cabinet configured");
      return status;
    } catch (err) {
      logger.error(
        { appId: appData._id, error: err },
        "Error processing My Cabinet configuration",
      );

      await this.props.update({
        status: "failed",
        statusText:
          "app_my-cabinet_admin.statusText.error_processing_configuration" satisfies MyCabinetAdminAllKeys,
      });

      throw err;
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

  public async install(appData: ConnectedAppData): Promise<void> {
    const logger = this.loggerFactory("install");
    logger.debug({ appId: appData._id }, "Installing My Cabinet");

    try {
      const { pagesService } = this.props.services;
      const headers = await pagesService.getPageHeaders({ limit: 50 });
      const preferredHeader =
        headers.items.find(
          (item) => resolvePageHeaderPosition(item) !== "fixed",
        ) ?? headers.items[0];

      const footers = await pagesService.getPageFooters({ limit: 1 });
      const headerId = preferredHeader?._id;
      const footerId = footers.items[0]?._id;

      const currentSettings = (appData.data as MyCabinetSettings) ?? {};
      const nextSettings: MyCabinetSettings = {
        publicPageDisabled: currentSettings.publicPageDisabled,
        headerId: currentSettings.headerId ?? headerId,
        footerId: currentSettings.footerId ?? footerId,
      };

      await this.props.update({
        data: nextSettings,
        status: "connected",
        statusText:
          "app_my-cabinet_admin.statusText.successfully_set_up" satisfies MyCabinetAdminAllKeys,
      });

      logger.info(
        {
          appId: appData._id,
          headerId: nextSettings.headerId,
          footerId: nextSettings.footerId,
        },
        "My Cabinet chrome seeded",
      );
    } catch (error) {
      logger.error(
        { appId: appData._id, error },
        "Failed to seed My Cabinet on install",
      );

      throw error;
    }

    logger.info({ appId: appData._id }, "My Cabinet installed");
  }

  public async processAppCall(
    appData: ConnectedAppData,
    slug: string[],
    request: ApiRequest,
  ): Promise<ApiResponse> {
    const action = slug.join("/");
    const logger = this.loggerFactory("processAppCall");
    logger.debug(
      { appId: appData._id, action, method: request.method },
      "Processing My Cabinet app call",
    );

    if (request.method === "GET" && action === "cabinet/appointments") {
      return this.getAppointments(appData, request);
    }

    if (request.method === "GET" && action === "cabinet/appointments/summary") {
      return this.getAppointmentsSummary(appData, request);
    }

    if (
      request.method === "GET" &&
      action === "cabinet/appointments/upcoming"
    ) {
      return this.getUpcomingAppointments(appData, request);
    }

    if (request.method === "GET" && action === "cabinet/appointments/past") {
      return this.getPastAppointments(appData, request);
    }

    if (request.method === "GET" && action === "cabinet/me") {
      return this.getCustomerMe(appData, request);
    }

    const appointmentByIdMatch = action.match(
      /^cabinet\/appointments\/([^/]+)$/,
    );

    if (request.method === "GET" && appointmentByIdMatch) {
      return this.getAppointmentById(appData, request, appointmentByIdMatch[1]);
    }

    logger.warn({ appId: appData._id, action }, "Unknown My Cabinet app call");

    return Response.json(
      { success: false, error: "not_found" },
      { status: 404 },
    );
  }

  public async resolveWaitlistAppId(): Promise<string | undefined> {
    const logger = this.loggerFactory("resolveWaitlistAppId");
    const waitlistApps =
      await this.props.services.connectedAppsService.getAppsByApp(
        WAITLIST_APP_NAME,
      );

    const waitlistApp = waitlistApps.find((app) => app.status === "connected");
    logger.debug(
      { waitlistAppId: waitlistApp?._id },
      "Resolved waitlist app for cabinet",
    );

    return waitlistApp?._id;
  }

  private async getAppointments(
    appData: ConnectedAppData,
    request: Request,
  ): Promise<Response> {
    const authorized = await this.authorizeSession(
      appData,
      request,
      "getAppointments",
    );

    const logger = this.loggerFactory("getAppointments");
    if (authorized instanceof Response) {
      logger.warn(
        { appId: appData._id, error: "unauthorized" },
        "Unauthorized cabinet request",
      );

      return authorized;
    }

    const now = new Date();
    const [upcoming, past] = await Promise.all([
      this.props.services.bookingService.getAppointments({
        customerId: authorized.customerId,
        range: { start: now },
        limit: 20,
        sort: [{ id: "dateTime", desc: false }],
      }),
      this.props.services.bookingService.getAppointments({
        customerId: authorized.customerId,
        range: { end: now },
        limit: 20,
        sort: [{ id: "dateTime", desc: true }],
      }),
    ]);

    logger.debug(
      {
        appId: appData._id,
        customerId: authorized.customerId,
        upcomingCount: upcoming.items.length,
        pastCount: past.items.length,
      },
      "Returning cabinet appointments",
    );

    const customer = await this.props.services.customersService.getCustomer(
      authorized.customerId,
    );

    return Response.json({
      success: true,
      customerId: authorized.customerId,
      customer: customer ? { name: customer.name } : undefined,
      upcoming: upcoming.items.map((a) => this.sanitizeAppointment(a)),
      past: past.items.map((a) => this.sanitizeAppointment(a)),
    });
  }

  private async getAppointmentsSummary(
    appData: ConnectedAppData,
    request: Request,
  ): Promise<Response> {
    const authorized = await this.authorizeSession(
      appData,
      request,
      "getAppointmentsSummary",
    );

    if (authorized instanceof Response) return authorized;

    const now = new Date();
    const [upcoming, past] = await Promise.all([
      this.props.services.bookingService.getAppointments({
        customerId: authorized.customerId,
        status: ["confirmed", "pending"],
        range: { start: now },
        limit: 1,
      }),
      this.props.services.bookingService.getAppointments({
        customerId: authorized.customerId,
        range: { end: now },
        limit: 1,
      }),
    ]);

    return Response.json({
      success: true,
      upcomingCount: upcoming.total ?? upcoming.items.length,
      pastCount: past.total ?? past.items.length,
    });
  }

  private async getUpcomingAppointments(
    appData: ConnectedAppData,
    request: Request,
  ): Promise<Response> {
    const authorized = await this.authorizeSession(
      appData,
      request,
      "getUpcomingAppointments",
    );

    if (authorized instanceof Response) return authorized;

    const now = new Date();
    const upcoming = await this.props.services.bookingService.getAppointments({
      customerId: authorized.customerId,
      range: { start: now },
      limit: 20,
      sort: [{ id: "dateTime", desc: false }],
    });

    return Response.json({
      success: true,
      items: upcoming.items.map((a) => this.sanitizeAppointment(a)),
      total: upcoming.total,
    });
  }

  private async getPastAppointments(
    appData: ConnectedAppData,
    request: Request,
  ): Promise<Response> {
    const authorized = await this.authorizeSession(
      appData,
      request,
      "getPastAppointments",
    );

    if (authorized instanceof Response) return authorized;

    const url = new URL(request.url);
    const page = Math.max(1, Number(url.searchParams.get("page") ?? 1));
    const limit = Math.min(
      20,
      Math.max(1, Number(url.searchParams.get("limit") ?? 10)),
    );

    const offset = (page - 1) * limit;
    const now = new Date();
    const past = await this.props.services.bookingService.getAppointments({
      customerId: authorized.customerId,
      range: { end: now },
      limit,
      offset,
      sort: [{ id: "dateTime", desc: true }],
    });

    const total = past.total ?? past.items.length;

    return Response.json({
      success: true,
      items: past.items.map((a) => this.sanitizeAppointment(a)),
      total,
      page,
      limit,
      hasNextPage: page * limit < total,
    });
  }

  private async getCustomerMe(
    appData: ConnectedAppData,
    request: Request,
  ): Promise<Response> {
    const authorized = await this.authorizeSession(
      appData,
      request,
      "getCustomerMe",
    );

    if (authorized instanceof Response) return authorized;

    const customer = await this.props.services.customersService.getCustomer(
      authorized.customerId,
    );

    if (!customer) {
      return Response.json(
        { success: false, error: "not_found" },
        { status: 404 },
      );
    }

    const smsConsent = customer.phone
      ? await this.props.services.smsConsentService.hasActiveCustomerSmsConsent(
          customer.phone,
        )
      : false;

    return Response.json({
      success: true,
      name: customer.name,
      email: customer.email,
      phone: customer.phone,
      id: customer._id,
      smsConsent,
    });
  }

  private async getAppointmentById(
    appData: ConnectedAppData,
    request: Request,
    appointmentId: string,
  ): Promise<Response> {
    const authorized = await this.authorizeSession(
      appData,
      request,
      "getAppointmentById",
    );

    if (authorized instanceof Response) return authorized;

    const appointment =
      await this.props.services.bookingService.getAppointment(appointmentId);

    if (!appointment || appointment.customerId !== authorized.customerId) {
      return Response.json(
        { success: false, error: "not_found" },
        { status: 404 },
      );
    }

    return Response.json({
      success: true,
      appointment: this.sanitizeAppointment(appointment),
    });
  }

  private sanitizeAppointment(appointment: Appointment) {
    return {
      _id: appointment._id,
      status: appointment.status,
      dateTime: appointment.dateTime,
      endAt: appointment.endAt,
      totalDuration: appointment.totalDuration,
      totalPrice: appointment.totalPrice,
      timeZone: appointment.timeZone,
      meetingInformation: appointment.meetingInformation,
      option: appointment.service
        ? { _id: appointment.service._id, name: appointment.service.name }
        : undefined,
      addons: appointment.addons?.map((a) => ({ _id: a._id, name: a.name })),
      fields: {
        name: appointment.fields.name,
        email: appointment.fields.email,
        phone: appointment.fields.phone,
      },
      payments: appointment.payments?.map((p) => ({
        amount: p.amount,
        paidAt: p.paidAt,
        status: p.status,
        type: p.type,
        method: p.method,
        refunds: p.refunds,
        ...("giftCardCode" in p ? { giftCardCode: p.giftCardCode } : {}),
      })),
    };
  }

  private async authorizeSession(
    appData: ConnectedAppData,
    request: Request,
    methodName: string,
  ): Promise<Response | { customerId: string; sessionId: string }> {
    const logger = this.loggerFactory(methodName);
    const sessionToken = readCookieValue(
      request.headers.get("cookie"),
      CUSTOMER_SESSION_COOKIE,
    );

    const session =
      await this.props.services.customerAuthService.authorizeSession(
        sessionToken,
      );

    if (!session || session.organizationId !== appData.organizationId) {
      logger.warn({ appId: appData._id }, "Unauthorized cabinet request");
      return Response.json(
        { success: false, error: "unauthorized" },
        { status: 401 },
      );
    }

    return {
      customerId: session.customerId,
      sessionId: session.sessionId,
    };
  }
}
