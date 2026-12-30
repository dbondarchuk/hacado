import {
  AvailableAppServices,
  ServiceAvailableApps,
} from "@hacado/app-store/services";
import type { BaseAllKeys } from "@hacado/i18n/keys";

import {
  ApiRequest,
  ApiResponse,
  App,
  AppScope,
  ConnectedApp,
  ConnectedAppData,
  ConnectedAppRequestError,
  ConnectedAppUninstallResult,
  ConnectedAppUpdateModel,
  IAvoActionProvider,
  IConnectedApp,
  IConnectedAppProps,
  IConnectedAppWithWebhook,
  IOAuthConnectedApp,
  IPublicEventContextProvider,
  isAppProcessStream,
  type AppProcessStream,
  type ProcessCriticalGrantRequirement,
} from "@hacado/types/apps";
import {
  BookingProviderScope,
  bookingProviderScopes,
  CalendarSourceScope,
  calendarSourceScopes,
  DefaultAppsConfiguration,
  DefaultAppScope,
  defaultAppScopes,
} from "@hacado/types/configuration/apps";
import { BookingConfiguration } from "@hacado/types/configuration/booking";
import {
  APP_CONNECTED_EVENT_TYPE,
  APP_FAILED_EVENT_TYPE,
  APP_INSTALLED_EVENT_TYPE,
  APP_UNINSTALLED_EVENT_TYPE,
  EventSource,
  PublicEventContextByApp,
} from "@hacado/types/events";
import {
  IConnectedAppsService,
  IServicesContainer,
} from "@hacado/types/services";
import { OrganizationMember, SessionUser } from "@hacado/types/users";
import { canInvokeAppProcess } from "@hacado/utils/app-access";
import { ObjectId } from "mongodb";
import pLimit from "p-limit";
import { cache } from "react";
import { getBuiltInAppData, getBuiltInAppsForScope } from "./built-in/utils";
import {
  CONNECTED_APPS_COLLECTION_NAME,
  MEMBERS_COLLECTION_NAME,
} from "./collections";
import { getDbConnection } from "./database";
import {
  getAppRequestSource,
  runWithAppRequestSource,
} from "./events/app-request-source";
import { BaseService } from "./services/base.service";

export class ConnectedAppsService
  extends BaseService
  implements IConnectedAppsService
{
  public getAppMetadata(
    appName: string,
  ):
    | (Pick<App, "target" | "minimumPlanTier"> &
        Partial<Pick<App, "displayName">>)
    | undefined {
    const app = ServiceAvailableApps[appName];
    return app
      ? {
          target: app.target,
          minimumPlanTier: app.minimumPlanTier,
          displayName: app.displayName,
        }
      : undefined;
  }

  public constructor(
    organizationId: string,
    protected readonly getServices: (
      organizationId?: string,
    ) => IServicesContainer,
  ) {
    super("ConnectedAppsService", organizationId);
  }

  public async createNewApp(
    name: string,
    memberId: string,
    source?: EventSource,
  ): Promise<string> {
    return runWithAppRequestSource(this.organizationId, source, () =>
      this.createNewAppWithSource(name, memberId, source),
    );
  }

  private async createNewAppWithSource(
    name: string,
    memberId: string,
    source?: EventSource,
  ): Promise<string> {
    const logger = this.loggerFactory("createNewApp");
    logger.debug({ name, memberId }, "Creating new app");

    const appDefinition = ServiceAvailableApps[name];
    if (!appDefinition) {
      logger.error({ name }, "Unknown app type");
      throw new Error("Unknown app type");
    }

    const target = appDefinition.target;

    if (appDefinition.dontAllowMultiple) {
      const existing = await this.getAppsByApp(name);
      const blocksInstall =
        target === "member"
          ? existing.some((app) => app.memberId === memberId)
          : existing.length > 0;

      if (blocksInstall) {
        logger.warn(
          { name, memberId, target, existingCount: existing.length },
          "App does not allow multiple installations",
        );

        throw new Error("app_already_installed");
      }
    }

    const app: ConnectedAppData = {
      _id: new ObjectId().toString(),
      organizationId: this.organizationId,
      status: "pending",
      statusText: "apps.common.statusText.pending" satisfies BaseAllKeys,
      name,
      memberId,
    };

    const db = await getDbConnection();
    const collection = db.collection<ConnectedAppData>(
      CONNECTED_APPS_COLLECTION_NAME,
    );

    await collection.insertOne(app);

    const { app: appData, service } = await this.getAppService(app._id);
    if (service.install) {
      logger.debug(
        { appId: appData._id, appName: appData.name },
        "Running install hook",
      );

      try {
        await service.install(appData);
      } catch (error) {
        logger.error(
          { appId: appData._id, appName: appData.name, error },
          "Install hook failed",
        );

        await this.updateApp(
          appData._id,
          {
            status: "failed",
            statusText: "apps.common.statusText.error" satisfies BaseAllKeys,
          },
          appData.organizationId,
        );

        throw error;
      }
    }

    await this.getServices().eventService.emit(
      APP_INSTALLED_EVENT_TYPE,
      { appId: app._id, appName: app.name },
      source ?? {
        actor: "member",
        actorId: memberId,
      },
    );

    logger.debug({ name, appId: app._id }, "Successfully created new app");

    return app._id;
  }

  public async deleteApp(
    appId: string,
    source?: EventSource,
  ): Promise<ConnectedAppUninstallResult> {
    return runWithAppRequestSource(this.organizationId, source, () =>
      this.deleteAppWithSource(appId, source),
    );
  }

  private async deleteAppWithSource(
    appId: string,
    source?: EventSource,
  ): Promise<ConnectedAppUninstallResult> {
    const logger = this.loggerFactory("deleteApp");
    logger.debug({ appId }, "Deleting app");
    const db = await getDbConnection();
    const collection = db.collection<ConnectedAppData>(
      CONNECTED_APPS_COLLECTION_NAME,
    );

    const { app, service } = await this.getAppService(appId);
    if (service.unInstall) {
      logger.debug({ appId, appName: app.name }, "Running uninstall");
      const uninstallResult = await service.unInstall(app);
      if (!uninstallResult.success) {
        logger.warn(
          { appId, appName: app.name, uninstallResult },
          "App uninstall blocked by app service",
        );

        return uninstallResult;
      }
    }

    await collection.deleteOne({
      _id: appId,
      organizationId: this.organizationId,
    });

    await this.cleanupAppReferences(appId, app);

    await this.getServices().eventService.emit(
      APP_UNINSTALLED_EVENT_TYPE,
      { appId: app._id, appName: app.name },
      source ?? { actor: "system" },
    );

    logger.debug({ appId, appName: app.name }, "Successfully deleted app");
    return { success: true, code: "ok" };
  }

  public async updateApp(
    appId: string,
    updateModel: ConnectedAppUpdateModel,
    organizationId?: string,
    source?: EventSource,
  ) {
    const logger = this.loggerFactory("updateApp");
    logger.debug(
      { appId, overrideOrganizationId: organizationId },
      "Updating app",
    );

    const db = await getDbConnection();
    const collection = db.collection<ConnectedAppData>(
      CONNECTED_APPS_COLLECTION_NAME,
    );

    const app = await collection.findOne({
      _id: appId,
      organizationId: organizationId ?? this.organizationId,
    });

    if (!app) {
      logger.error(
        { appId, overrideOrganizationId: organizationId },
        "App not found",
      );

      throw new Error("App not found");
    }

    await collection.updateOne(
      {
        _id: appId,
        organizationId: organizationId ?? this.organizationId,
      },
      {
        $set: {
          ...updateModel,
        },
      },
    );

    if (
      typeof updateModel.status !== "undefined" &&
      updateModel.status !== app.status
    ) {
      const eventType =
        updateModel.status === "failed"
          ? APP_FAILED_EVENT_TYPE
          : updateModel.status === "connected"
            ? APP_CONNECTED_EVENT_TYPE
            : null;

      if (eventType) {
        await this.getServices().eventService.emit(
          eventType,
          {
            appId: app._id,
            appName: app.name,
            memberId: app.memberId,
          },
          source ??
            getAppRequestSource(organizationId ?? this.organizationId) ?? {
              actor: "system",
            },
        );
      }
    }

    logger.debug(
      { appId, appName: app.name, overrideOrganizationId: organizationId },
      "Successfully updated app",
    );
  }

  private async cleanupAppReferences(appId: string, app: ConnectedAppData) {
    const logger = this.loggerFactory("cleanupAppReferences");
    const services = this.getServices();
    const scopes = ServiceAvailableApps[app.name]?.scope ?? [];

    logger.debug(
      { appId, appName: app.name, scopes },
      "Cleaning app references",
    );

    // Company-usage scopes that write org defaultApps
    if (
      scopes.some((scope) =>
        defaultAppScopes.includes(scope as DefaultAppScope),
      )
    ) {
      const currentDefaultApps =
        await services.configurationService.getConfiguration("defaultApps");

      const nextDefaultApps: DefaultAppsConfiguration = {
        ...(currentDefaultApps ?? {}),
      };

      let hasDefaultAppsChanges = false;

      if (nextDefaultApps.paymentAppId === appId) {
        delete nextDefaultApps.paymentAppId;
        hasDefaultAppsChanges = true;
      }

      if (nextDefaultApps.emailSenderAppId === appId) {
        delete nextDefaultApps.emailSenderAppId;
        hasDefaultAppsChanges = true;
      }

      if (nextDefaultApps.textMessageSenderAppId === appId) {
        delete nextDefaultApps.textMessageSenderAppId;
        hasDefaultAppsChanges = true;
      }

      if (nextDefaultApps.textMessageResponderAppId === appId) {
        delete nextDefaultApps.textMessageResponderAppId;
        hasDefaultAppsChanges = true;
      }

      if (hasDefaultAppsChanges) {
        await services.configurationService.setConfiguration(
          "defaultApps",
          nextDefaultApps,
          { actor: "system" },
        );

        logger.debug({ appId }, "Removed app from default apps configuration");
      }
    }

    if (
      scopes.some((scope) =>
        bookingProviderScopes.includes(scope as BookingProviderScope),
      )
    ) {
      const currentBooking =
        await services.configurationService.getConfiguration("booking");

      const nextBooking: BookingConfiguration = {
        ...(currentBooking as BookingConfiguration),
      };

      let hasBookingChanges = false;

      if (nextBooking.scheduleAppId === appId) {
        delete nextBooking.scheduleAppId;
        hasBookingChanges = true;
      }

      if (nextBooking.availabilityProviderAppId === appId) {
        delete nextBooking.availabilityProviderAppId;
        hasBookingChanges = true;
      }

      if (hasBookingChanges) {
        await services.configurationService.setConfiguration(
          "booking",
          nextBooking,
          { actor: "system" },
        );

        logger.debug(
          { appId },
          "Removed app from booking schedule/availability providers",
        );
      }
    }

    if (
      scopes.some((scope) =>
        calendarSourceScopes.includes(scope as CalendarSourceScope),
      )
    ) {
      const db = await getDbConnection();
      const members = db.collection<OrganizationMember>(
        MEMBERS_COLLECTION_NAME,
      );

      await members.updateMany(
        { organizationId: this.organizationId },
        { $pull: { calendarSources: { appId } } },
      );

      logger.debug({ appId }, "Removed app from member calendar sources");
    }

    if (scopes.includes("meeting-url-provider")) {
      const db = await getDbConnection();
      const members = db.collection<OrganizationMember>(
        MEMBERS_COLLECTION_NAME,
      );

      await members.updateMany(
        {
          organizationId: this.organizationId,
          meetingUrlProviderAppId: appId,
        },
        { $unset: { meetingUrlProviderAppId: "" } },
      );

      logger.debug({ appId }, "Cleared member meeting URL provider references");
    }
  }

  public async requestLoginUrl(appId: string): Promise<string> {
    const logger = this.loggerFactory("requestLoginUrl");
    logger.debug({ appId }, "Requesting login URL");

    const db = await getDbConnection();
    const collection = db.collection<ConnectedAppData>(
      CONNECTED_APPS_COLLECTION_NAME,
    );

    const app = await collection.findOne({
      _id: appId,
      organizationId: this.organizationId,
    });

    if (!app) {
      const message = "App not found";
      logger.error({ appId }, message);
      throw new Error(message);
    }

    const appService = ServiceAvailableApps[app.name];
    if (!appService || appService.type !== "oauth") {
      const message = "App type is not supported";
      logger.error(
        { appId, appName: app.name, appType: appService.type },
        message,
      );

      throw new Error(message);
    }

    const service = AvailableAppServices[app.name](
      this.getAppServiceProps(appId),
    );

    const loginUrl = await (service as any as IOAuthConnectedApp).getLoginUrl(
      appId,
    );

    logger.debug({ appId, appName: app.name }, "Successfully got login URL");

    return loginUrl;
  }

  public async processRedirect(name: string, request: ApiRequest, data?: any) {
    const logger = this.loggerFactory("processRedirect");
    logger.debug(
      { name, request: { method: request.method, url: request.url } },
      "Processing OAuth redirect",
    );

    const appService = ServiceAvailableApps[name];
    if (!appService || appService.type !== "oauth") {
      logger.error({ name }, "App type is not supported");
      throw new Error("App type is not supported");
    }

    const service = AvailableAppServices[name](this.getAppServiceProps(""));

    const result = await (service as any as IOAuthConnectedApp).processRedirect(
      request,
      data,
    );

    const db = await getDbConnection();
    const collection = db.collection<ConnectedAppData>(
      CONNECTED_APPS_COLLECTION_NAME,
    );

    const app = await collection.findOne({
      _id: result.appId,
      // WARNING: This is a workaround to allow OAuth redirects to be processed without a organizationId
      //organizationId: this.organizationId,
    });

    if (!app) {
      logger.error({ appId: result.appId }, "App not found");
      throw new Error("App not found");
    }

    if ("error" in result) {
      logger.error(
        { appId: result.appId, error: result.error },
        "OAuth redirect failed",
      );

      await this.updateApp(
        result.appId,
        {
          status: "failed",
          statusText: {
            key: result.error,
            args: result.errorArgs ?? {},
          },
        },
        app.organizationId,
      );
    } else {
      logger.debug({ appId: result.appId }, "OAuth redirect successful");
      await this.updateApp(
        result.appId,
        {
          status: "connected",
          statusText: "apps.common.statusText.connected" satisfies BaseAllKeys,
          ...result,
        },
        app.organizationId,
      );

      const connectedApp = await collection.findOne({
        _id: result.appId,
      });

      if (connectedApp) {
        const props = this.getServices(
          connectedApp.organizationId,
        ).connectedAppsService.getAppServiceProps(connectedApp._id);

        const postConnectService = AvailableAppServices[connectedApp.name](
          props,
        ) as any as IOAuthConnectedApp;

        if (typeof postConnectService.afterOAuthConnected === "function") {
          try {
            await postConnectService.afterOAuthConnected(connectedApp);
          } catch (error: unknown) {
            logger.error(
              {
                appId: result.appId,
                appName: connectedApp.name,
                error: error instanceof Error ? error.message : String(error),
              },
              "afterOAuthConnected hook failed",
            );
          }
        }
      }
    }

    logger.debug(
      { appId: result.appId },
      "OAuth redirect processing completed",
    );
  }

  public async processWebhook(appId: string, request: ApiRequest) {
    const logger = this.loggerFactory("processWebhook");
    logger.debug(
      { appId, request: { method: request.method, url: request.url } },
      "Processing webhook",
    );

    const app = await this.getApp(appId);
    const appService = AvailableAppServices[app.name](
      this.getAppServiceProps(appId),
    ) as IConnectedAppWithWebhook;

    if (
      !("processWebhook" in appService) ||
      !appService.processWebhook ||
      typeof appService.processWebhook !== "function"
    ) {
      logger.debug(
        { appId, appName: app.name },
        "App does not process webhooks",
      );

      return Response.json(
        {
          error: `App ${app.name} does not process webhooks`,
        },
        { status: 405 },
      );
    }

    const result = await appService.processWebhook(app, request);
    logger.debug({ appId }, "Returning webhook response");
    return result;
  }

  public async processStaticWebhook(appName: string, request: ApiRequest) {
    const logger = this.loggerFactory("processStaticWebhook");
    logger.debug(
      { appName, request: { method: request.method, url: request.url } },
      "Processing static app webhook",
    );

    const app = ServiceAvailableApps[appName];
    if (!app) {
      logger.error({ appName }, "App not found");
      throw new Error("App not found");
    }

    const service = AvailableAppServices[appName](
      this.getAppServiceProps(""),
    ) as IConnectedAppWithWebhook;

    if (
      !("processStaticWebhook" in service) ||
      !service.processStaticWebhook ||
      typeof service.processStaticWebhook !== "function"
    ) {
      logger.debug({ appName }, "App does not process webhooks");
      return Response.json(
        {
          error: `App ${appName} does not process webhooks`,
        },
        { status: 405 },
      );
    }

    const result = await service.processStaticWebhook(
      request,
      (organizationId) =>
        this.getServices(
          organizationId,
        ).connectedAppsService.getAppServiceProps(organizationId),
    );

    logger.debug({ appName }, "Returning static app webhook response");
    return result;
  }

  public async processAppCall(
    appId: string,
    slug: string[],
    request: ApiRequest,
  ) {
    const logger = this.loggerFactory("processAppCall");
    logger.debug(
      { appId, slug, request: { method: request.method, url: request.url } },
      "Processing app call",
    );

    const app = await this.getApp(appId);
    const appService = AvailableAppServices[app.name](
      this.getAppServiceProps(appId),
    ) as IConnectedAppWithWebhook;

    if (!("processAppCall" in appService) || !appService.processAppCall) {
      logger.debug(
        { appId, appName: app.name },
        "App does not process app calls",
      );

      return Response.json(
        {
          error: `App ${app.name} does not process app calls`,
        },
        { status: 405 },
      );
    }

    const result = await appService.processAppCall(app, slug, request);
    logger.debug({ appId, slug }, "Returning app call response");

    return result;
  }

  public async getAdminCallPermission(
    appId: string,
    slug: string[],
    request: ApiRequest,
  ) {
    const { app, service } = await this.getAppService<IConnectedApp>(appId);
    return service.getRequiredPermissionForAdminCall?.(app, slug, request);
  }

  public async getAdminCallCriticalGrant(
    appId: string,
    slug: string[],
    request: ApiRequest,
  ): Promise<ProcessCriticalGrantRequirement | null> {
    const { app, service } = await this.getAppService<IConnectedApp>(appId);
    return (
      (await service.getRequiredCriticalGrantForAdminCall?.(
        app,
        slug,
        request,
      )) ?? null
    );
  }

  public async processAdminCall(
    appId: string,
    slug: string[],
    request: ApiRequest,
    user: SessionUser,
    source?: EventSource,
  ): Promise<ApiResponse | AppProcessStream | undefined> {
    const { app, service } = await this.getAppService<IConnectedApp>(appId);
    if (!service.processAdminCall) {
      return Response.json(
        { error: "App does not support admin calls" },
        { status: 405 },
      );
    }

    const permission = await service.getRequiredPermissionForAdminCall?.(
      app,
      slug,
      request.clone(),
    );

    const target = ServiceAvailableApps[app.name]?.target ?? "company";
    if (!permission || !canInvokeAppProcess(user, target, permission)) {
      throw new ConnectedAppRequestError(
        "forbidden",
        undefined,
        403,
        "Forbidden",
      );
    }

    const requestSource =
      source?.actor === "member" && source.actorId === user.memberId
        ? source
        : undefined;

    const result = await runWithAppRequestSource(
      this.organizationId,
      requestSource,
      () => service.processAdminCall!(app, slug, request, user, requestSource),
    );

    if (isAppProcessStream(result)) {
      return {
        ...result,
        run: (ctx) =>
          runWithAppRequestSource(this.organizationId, requestSource, () =>
            result.run(ctx),
          ),
      };
    }

    return result;
  }

  public async getAvoActionPermission(
    appId: string,
    action: string,
    payload: Record<string, unknown>,
  ) {
    const { app, service } =
      await this.getAppService<Partial<IAvoActionProvider>>(appId);

    return service.getRequiredPermissionForAvoAction?.(app, action, payload);
  }

  public async getAvoActionCriticalGrant(
    appId: string,
    action: string,
    payload: Record<string, unknown>,
  ): Promise<ProcessCriticalGrantRequirement | null> {
    const { app, service } =
      await this.getAppService<Partial<IAvoActionProvider>>(appId);

    return (
      (await service.getRequiredCriticalGrantForAvoAction?.(
        app,
        action,
        payload,
      )) ?? null
    );
  }

  public async processAvoAction(
    appId: string,
    action: string,
    payload: Record<string, unknown>,
    user: SessionUser,
    source?: EventSource,
    request?: ApiRequest,
  ): Promise<unknown> {
    const { app, service } =
      await this.getAppService<Partial<IAvoActionProvider>>(appId);

    if (!service.processAvoAction) {
      throw new ConnectedAppRequestError(
        "avo_action_unsupported",
        { appId, action },
        405,
        "App does not support Avo actions",
      );
    }

    const permission = await service.getRequiredPermissionForAvoAction?.(
      app,
      action,
      payload,
    );

    const target = ServiceAvailableApps[app.name]?.target ?? "company";
    if (!permission || !canInvokeAppProcess(user, target, permission)) {
      throw new ConnectedAppRequestError(
        "forbidden",
        undefined,
        403,
        "Forbidden",
      );
    }

    const requestSource =
      source?.actor === "member" && source.actorId === user.memberId
        ? source
        : undefined;

    return runWithAppRequestSource(this.organizationId, requestSource, () =>
      service.processAvoAction!(
        app,
        action,
        payload,
        user,
        requestSource,
        request,
      ),
    );
  }

  public async processAppExternalCall(
    appId: string,
    slug: string[],
    request: Request,
  ): Promise<Response | undefined> {
    const logger = this.loggerFactory("processAppExternalCall");
    logger.debug(
      { appId, slug, request: { method: request.method, url: request.url } },
      "Processing external app call",
    );

    const app = await this.getApp(appId);
    const appService = AvailableAppServices[app.name](
      this.getAppServiceProps(appId),
    );

    if (
      !("processAppExternalCall" in appService) ||
      !appService.processAppExternalCall
    ) {
      logger.debug(
        { appId, appName: app.name },
        "App does not process external app calls",
      );

      return new Response(
        JSON.stringify({
          error: `App ${app.name} does not process external app calls`,
        }),
        { status: 405, headers: { "Content-Type": "application/json" } },
      );
    }

    const result = await appService.processAppExternalCall(app, slug, request);
    logger.debug({ appId, slug }, "Returning external app call response");

    return result;
  }

  public async processStaticAdminCall(
    appName: string,
    slug: string[],
    request: ApiRequest,
    user: SessionUser,
  ): Promise<ApiResponse | undefined> {
    const service = AvailableAppServices[appName](
      this.getAppServiceStaticProps(appName),
    );

    if (!service.processStaticAdminCall) {
      return Response.json(
        { error: "App does not support static admin calls" },
        { status: 405 },
      );
    }

    return service.processStaticAdminCall(slug, request, user);
  }

  public async getAppStatus(appId: string): Promise<ConnectedApp> {
    const logger = this.loggerFactory("getAppStatus");
    logger.debug({ appId }, "Getting app status");
    const db = await getDbConnection();
    const collection = db.collection<ConnectedAppData>(
      CONNECTED_APPS_COLLECTION_NAME,
    );

    const result = await collection.findOne({
      _id: appId,
      organizationId: this.organizationId,
    });

    if (!result) {
      logger.error({ appId }, "App not found");
      throw new Error("App not found");
    }

    const { data: __, token: ____, ...app } = result;

    logger.debug({ appId }, "Returning app status");
    return app;
  }

  public async getApps(): Promise<ConnectedApp[]> {
    const logger = this.loggerFactory("getApps");
    logger.debug({}, "Getting all apps");
    const db = await getDbConnection();
    const collection = db.collection<ConnectedAppData>(
      CONNECTED_APPS_COLLECTION_NAME,
    );

    const result = await collection
      .find({ organizationId: this.organizationId })
      .toArray();

    logger.debug({ count: result.length }, "Returning all apps");
    return result.map(({ data: __, token: ___, ...app }) => app);
  }

  public async getAppsByScope(...scope: AppScope[]): Promise<ConnectedApp[]> {
    const logger = this.loggerFactory("getAppsByScope");
    logger.debug({ scope }, "Getting apps by scope");
    const result = await this.getAppsByScopeWithData(...scope);

    logger.debug({ scope, count: result.length }, "Returning apps by scope");
    return result.map(({ data: __, token: ___, ...app }) => app);
  }

  public async getAppsByApp(...appNames: string[]): Promise<ConnectedApp[]> {
    const logger = this.loggerFactory("getAppsByApp");
    if (appNames.length === 0) {
      return [];
    }

    logger.debug({ appNames }, "Getting apps by app names");
    const db = await getDbConnection();
    const collection = db.collection<ConnectedAppData>(
      CONNECTED_APPS_COLLECTION_NAME,
    );

    const result = await collection
      .find({
        name: { $in: appNames },
        organizationId: this.organizationId,
      })
      .toArray();

    logger.debug({ appNames, count: result.length }, "Returning apps by names");
    return result.map(({ data: __, token: ___, ...app }) => app);
  }

  public async getAppsByScopeWithData(
    ...scope: AppScope[]
  ): Promise<ConnectedAppData[]> {
    const logger = this.loggerFactory("getAppsByScopeWithData");
    logger.debug({ scope }, "Getting apps by scope with data");
    const db = await getDbConnection();
    const collection = db.collection<ConnectedAppData>(
      CONNECTED_APPS_COLLECTION_NAME,
    );

    const possibleAppNames = Object.keys(ServiceAvailableApps).filter(
      (appName) =>
        ServiceAvailableApps[appName].scope.some((s) => scope.includes(s)),
    );

    const result = await collection
      .find({
        name: {
          $in: possibleAppNames,
        },
        organizationId: this.organizationId,
      })
      .toArray();

    logger.debug(
      { scope, count: result.length },
      "Returning apps by scope with data",
    );

    return result;
  }

  public async getAppsByType(type: App["type"]) {
    const logger = this.loggerFactory("getAppsByType");
    logger.debug({ type }, "Getting apps by type");
    const db = await getDbConnection();
    const collection = db.collection<ConnectedAppData>(
      CONNECTED_APPS_COLLECTION_NAME,
    );

    const possibleAppNames = Object.keys(ServiceAvailableApps).filter(
      (appName) => ServiceAvailableApps[appName].type === type,
    );

    const result = await collection
      .find({
        name: {
          $in: possibleAppNames,
        },
        organizationId: this.organizationId,
      })
      .map((app) => ({ id: app._id, name: app.name }))
      .toArray();

    logger.debug({ type, count: result.length }, "Returning apps by type");
    return result;
  }

  public async getApp(appId: string): Promise<ConnectedAppData> {
    const logger = this.loggerFactory("getApp");
    logger.debug({ appId }, "Getting app data");
    const db = await getDbConnection();
    const collection = db.collection<ConnectedAppData>(
      CONNECTED_APPS_COLLECTION_NAME,
    );

    const result = await collection.findOne({
      _id: appId,
      organizationId: this.organizationId,
    });

    if (!result) {
      logger.error({ appId }, "App not found");
      throw new Error("App not found");
    }

    logger.debug({ appId }, "Returning app data");
    return result;
  }

  public async getAppsData(appIds: string[]): Promise<ConnectedAppData[]> {
    const logger = this.loggerFactory("getAppsData");
    logger.debug({ appIds }, "Getting apps data");
    const db = await getDbConnection();
    const collection = db.collection<ConnectedAppData>(
      CONNECTED_APPS_COLLECTION_NAME,
    );

    const result = await collection
      .find({
        _id: {
          $in: appIds,
        },
        organizationId: this.organizationId,
      })
      .toArray();

    logger.debug({ appIds, count: result.length }, "Returning apps data");
    return result;
  }

  public async getAppService<T>(
    appId: string,
  ): Promise<{ service: IConnectedApp & T; app: ConnectedApp }> {
    const logger = this.loggerFactory("getAppService");
    logger.debug({ appId }, "Getting app service");
    const db = await getDbConnection();
    const collection = db.collection<ConnectedAppData>(
      CONNECTED_APPS_COLLECTION_NAME,
    );

    const app = await collection.findOne({
      _id: appId,
      organizationId: this.organizationId,
    });

    if (!app) {
      logger.error({ appId }, "App not found");
      throw new Error(`App ${appId} was not found`);
    }

    const service = AvailableAppServices[app.name](
      this.getAppServiceProps(appId),
    ) as any as T & IConnectedApp;

    logger.debug({ appId }, "Returning app service");
    return { app, service };
  }

  public getAppServiceProps(
    appId: string,
    organizationId?: string,
  ): IConnectedAppProps {
    return {
      update: (updateModel) =>
        this.updateApp(appId, updateModel, organizationId),
      services: this.getServices(),
      getDbConnection: getDbConnection,
      organizationId: organizationId ?? this.organizationId,
    };
  }

  public getAppServiceStaticProps(appName: string): IConnectedAppProps {
    const logger = this.loggerFactory("getAppServiceStaticProps");
    logger.debug({ appName }, "Getting app service static props");
    try {
      const appService = AvailableAppServices[appName];
      if (!appService) {
        logger.error({ appName }, "App service not found");
        throw new Error(`App service ${appName} was not found`);
      }

      return {
        organizationId: this.organizationId,
        update: async (updateModel) => {
          logger.error(
            { appName },
            `App called update method from static request`,
          );

          throw new Error(
            `App ${appName} called update method from static request`,
          );
        },
        services: this.getServices(),
        getDbConnection: getDbConnection,
      };
    } catch (error) {
      logger.error(
        { appName, error },
        "Error getting app service static props",
      );

      throw error;
    }
  }

  public async collectPublicEventContext(
    request: Request,
  ): Promise<PublicEventContextByApp> {
    const logger = this.loggerFactory("collectPublicEventContext");
    const collected: PublicEventContextByApp = {};

    await this.invokeAppsByScope<IPublicEventContextProvider>(
      "public-event-context-provider",
      async (appData, service) => {
        if (typeof service.getPublicEventContext !== "function") {
          return;
        }

        const context = await service.getPublicEventContext(appData, request);
        if (!context || Object.keys(context).length === 0) {
          return;
        }

        collected[appData._id] = context;
        logger.debug(
          {
            appId: appData._id,
            appName: appData.name,
            keys: Object.keys(context),
          },
          "Collected public event context from app",
        );
      },
      { ignoreErrors: true },
    );

    return collected;
  }

  public async attachPublicEventContext<
    S extends Exclude<EventSource, { actor: "system" }>,
  >(source: S, request: Request): Promise<S> {
    const publicContext = await this.collectPublicEventContext(request);
    if (Object.keys(publicContext).length === 0) {
      return source;
    }

    return {
      ...source,
      context: {
        ...source.context,
        public: {
          ...source.context?.public,
          ...publicContext,
        },
      },
    };
  }

  public async invokeAppsByScope<T, TReturn = void>(
    scope: AppScope,
    callback: (app: ConnectedAppData, service: T) => Promise<TReturn>,
    options?: {
      concurrencyLimit?: number;
      ignoreErrors?: boolean;
    },
  ): Promise<(TReturn | undefined)[]> {
    const logger = this.loggerFactory("invokeAppsByScope");
    logger.debug({ scope }, "Invoking apps for scope");

    const { concurrencyLimit = 10, ignoreErrors = false } = options ?? {};
    const limit = pLimit(concurrencyLimit);

    const apps = await this.getAppsByScopeWithData(scope);

    logger.debug({ scope, count: apps.length }, "Retrieved apps for scope");

    const appPromises = apps.map(async (appData) => {
      logger.debug(
        { appName: appData.name, appId: appData._id },
        "Invoking app callback",
      );

      const service = AvailableAppServices[appData.name](
        this.getAppServiceProps(appData._id),
      ) as any as T;

      try {
        const result = await callback(appData, service);
        logger.debug(
          { appName: appData.name, appId: appData._id },
          "App callback completed",
        );

        return result;
      } catch (error) {
        if (!ignoreErrors) {
          logger.error(
            { appName: appData.name, appId: appData._id, error },
            "Error in app callback",
          );

          throw error;
        } else {
          logger.warn(
            { appName: appData.name, appId: appData._id, error },
            "Error in app callback, ignoring",
          );
        }
      }
    });

    const builtIns = getBuiltInAppsForScope(scope);

    logger.debug(
      { builtIns: builtIns.map((h) => h.name), scope },
      "Built-in apps for scope",
    );

    const builtInAppPromises = builtIns.map(async (app) => {
      logger.debug({ appName: app.name }, "Invoking built-in app");

      try {
        const services = this.getServices();
        const service = new app.getService(this.organizationId, services);
        const contacts =
          await services.teamService.getOrganizationAdminContacts();

        const contact = contacts[0];
        if (!contact) {
          logger.error(
            { appName: app.name },
            "Organization admin member not found",
          );

          throw new Error("Organization admin member not found");
        }

        return await callback(
          getBuiltInAppData(this.organizationId, contact.memberId, app.name),
          service,
        );
      } catch (error) {
        if (!ignoreErrors) {
          logger.error(
            { appName: app.name, error },
            "Error invoking built-in app",
          );

          throw error;
        } else {
          logger.warn(
            { appName: app.name, error },
            "Error invoking built-in app, ignoring",
          );
        }
      }
    });

    const allPromises = [...builtInAppPromises, ...appPromises];

    const results = await Promise.all(allPromises.map((p) => limit(() => p)));

    logger.debug({ scope }, "invokeAppsByScope finished");
    return results;
  }
}

export class CachedConnectedAppsService extends ConnectedAppsService {
  private cachedGetApps = cache(async () => {
    const logger = this.loggerFactory("cachedGetApps");
    logger.debug({}, "Getting apps");
    const db = await getDbConnection();
    const collection = db.collection<ConnectedAppData>(
      CONNECTED_APPS_COLLECTION_NAME,
    );

    const apps = await collection
      .find({ organizationId: this.organizationId })
      .toArray();

    logger.debug({ count: apps.length }, "Returning apps");

    return apps;
  });

  public async getApps(): Promise<ConnectedApp[]> {
    const apps = await this.cachedGetApps();
    return apps.map(({ data: __, ...app }) => app);
  }

  public async getAppsByScopeWithData(
    ...scope: AppScope[]
  ): Promise<ConnectedAppData[]> {
    const apps = await this.cachedGetApps();
    return apps.filter((app) =>
      scope.some((s) =>
        (ServiceAvailableApps[app.name]?.scope ?? []).includes(s),
      ),
    );
  }

  public async getAppsByScope(...scope: AppScope[]): Promise<ConnectedApp[]> {
    const apps = await this.cachedGetApps();
    return apps
      .filter((app) =>
        scope.some((s) =>
          (ServiceAvailableApps[app.name]?.scope ?? []).includes(s),
        ),
      )
      .map(({ data: __, token: ___, ...app }) => app);
  }

  public async getAppsByApp(...appNames: string[]): Promise<ConnectedApp[]> {
    if (appNames.length === 0) {
      return [];
    }

    const set = new Set(appNames);
    const apps = await this.cachedGetApps();
    return apps
      .filter((app) => set.has(app.name))
      .map(({ data: __, token: ___, ...app }) => app);
  }

  public async getApp(appId: string): Promise<ConnectedAppData> {
    const apps = await this.cachedGetApps();
    const app = apps.find((app) => app._id === appId);

    if (!app) {
      throw new Error(`App ${appId} not found`);
    }

    return app;
  }
}
