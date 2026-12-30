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
import type { AppProcessStream } from "../apps/process-stream";
import type { EventSource } from "../events/envelope";
import type { RequiredPermission } from "../users/permissions";
import type { SessionUser } from "../users/session-user";

export interface IConnectedAppsService {
  /** Catalog metadata without importing app registrations into consumers. */
  getAppMetadata(
    appName: string,
  ):
    | (Pick<App, "target" | "minimumPlanTier"> &
        Partial<Pick<App, "displayName">>)
    | undefined;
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
  getAdminCallPermission(
    appId: string,
    slug: string[],
    request: ApiRequest,
  ): Promise<RequiredPermission | undefined>;
  getAdminCallCriticalGrant(
    appId: string,
    slug: string[],
    request: ApiRequest,
  ): Promise<ProcessCriticalGrantRequirement | null>;
  processAdminCall(
    appId: string,
    slug: string[],
    request: ApiRequest,
    user: SessionUser,
    source?: EventSource,
  ): Promise<ApiResponse | AppProcessStream | undefined>;
  getAvoActionPermission(
    appId: string,
    action: string,
    payload: Record<string, unknown>,
  ): Promise<RequiredPermission | undefined>;
  getAvoActionCriticalGrant(
    appId: string,
    action: string,
    payload: Record<string, unknown>,
  ): Promise<ProcessCriticalGrantRequirement | null>;
  processAvoAction(
    appId: string,
    action: string,
    payload: Record<string, unknown>,
    user: SessionUser,
    source?: EventSource,
    request?: ApiRequest,
  ): Promise<unknown>;
  processAppExternalCall(
    appId: string,
    slug: string[],
    request: Request,
  ): Promise<Response | undefined>;
  processStaticAdminCall(
    appName: string,
    slug: string[],
    request: ApiRequest,
    user: SessionUser,
  ): Promise<ApiResponse | undefined>;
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
