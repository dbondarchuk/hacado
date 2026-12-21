import type { App, AppScope } from "../apps/app";
import {
  ConnectedApp,
  ConnectedAppData,
  ConnectedAppUpdateModel,
} from "../apps/connected-app.data";
import type { IConnectedAppProps } from "../apps/connected-app.props";
import {
  ApiRequest,
  ApiResponse,
  ConnectedAppUninstallResult,
  IConnectedApp,
  type ProcessCriticalGrantRequirement,
} from "../apps/connected-app.service";
import type { EventSource } from "../events/envelope";
import type { RequiredPermission } from "../users/permissions";
import type { SessionUser } from "../users/session-user";

export interface IConnectedAppsService {
  /** Catalog metadata without importing app registrations into consumers. */
  getAppMetadata(
    appName: string,
  ): Pick<App, "target" | "minimumPlanTier"> | undefined;
  getProcessCriticalGrant(
    appId: string,
    data: unknown,
  ): Promise<ProcessCriticalGrantRequirement | null>;
  getProcessPermission(
    appId: string,
    data: unknown,
  ): Promise<RequiredPermission | undefined>;
  createNewApp(
    name: string,
    memberId: string,
    source?: EventSource,
  ): Promise<string>;
  deleteApp(
    appId: string,
    source?: EventSource,
  ): Promise<ConnectedAppUninstallResult>;
  updateApp(
    appId: string,
    updateModel: ConnectedAppUpdateModel,
    organizationId?: string,
    source?: EventSource,
  ): Promise<void>;
  requestLoginUrl(appId: string): Promise<string>;
  processRedirect(name: string, request: ApiRequest, data?: any): Promise<void>;
  processWebhook(
    appId: string,
    request: ApiRequest,
  ): Promise<ApiResponse | undefined>;
  processStaticWebhook(
    appName: string,
    request: ApiRequest,
  ): Promise<ApiResponse | undefined>;
  processAppCall(
    appId: string,
    slug: string[],
    request: ApiRequest,
  ): Promise<ApiResponse | undefined>;
  processAppExternalCall(
    appId: string,
    slug: string[],
    request: Request,
  ): Promise<Response | undefined>;
  processRequest(
    appId: string,
    data: any,
    request: ApiRequest,
    user: SessionUser,
    source?: EventSource,
  ): Promise<any>;
  processStaticRequest(
    appName: string,
    data: any,
    request: ApiRequest,
    user: SessionUser,
  ): Promise<any>;
  processFormRequest(
    appId: string,
    formData: FormData,
    request: ApiRequest,
    user: SessionUser,
  ): Promise<any>;
  getAppStatus(appId: string): Promise<ConnectedApp>;
  getApps(): Promise<ConnectedApp[]>;
  getAppsByScope(...scope: AppScope[]): Promise<ConnectedApp[]>;
  getAppsByApp(...appNames: string[]): Promise<ConnectedApp[]>;
  getAppsByScopeWithData(...scope: AppScope[]): Promise<ConnectedAppData[]>;
  getAppsByType(type: App["type"]): Promise<{ id: string; name: string }[]>;
  getApp(appId: string): Promise<ConnectedAppData>;
  getAppsData(appIds: string[]): Promise<ConnectedAppData[]>;
  getAppService<T>(
    appId: string,
  ): Promise<{ service: IConnectedApp & T; app: ConnectedAppData }>;
  getAppServiceProps(appId: string): IConnectedAppProps;

  /**
   * Invokes installed `public-event-context-provider` apps and returns
   * non-empty contexts keyed by connected app id.
   */
  collectPublicEventContext(
    request: Request,
  ): Promise<Record<string, Record<string, any>>>;

  /**
   * Attaches collected public event context onto a customer/visitor event source.
   */
  attachPublicEventContext<S extends Exclude<EventSource, { actor: "system" }>>(
    source: S,
    request: Request,
  ): Promise<S>;

  invokeAppsByScope<T, TReturn = void>(
    scope: AppScope,
    callback: (app: ConnectedAppData, service: T) => Promise<TReturn>,
    options?: {
      concurrencyLimit?: number;
      ignoreErrors?: boolean;
    },
  ): Promise<(TReturn | undefined)[]>;
}
