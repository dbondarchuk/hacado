import { assertCanAccessConnectedApp } from "@/lib/auth/app-access";
import { assertAndConsumeCritical } from "@/lib/auth/sensitive-action";
import type { AvoApplyResult } from "@hacado/ai-avo/contracts";
import { withCatalogTarget } from "@hacado/app-store/utils";
import {
  ConnectedAppRequestError,
  isAppProcessStream,
} from "@hacado/types/apps";
import type { EventSource } from "@hacado/types/events";
import type { IServicesContainer } from "@hacado/types/services";
import type { SessionUser } from "@hacado/types/users";
import { canInvokeAppProcess } from "@hacado/utils/app-access";

/**
 * Thin apply path for installed-app proposals.
 *
 * Apps propose `{ app|appId, action, ...fields }` (kind: generic). Execution
 * always goes through `connectedAppsService.processAvoAction` — never add
 * per-app / per-action branches here.
 */
export async function applyConnectedAppRequest(
  services: IServicesContainer,
  user: SessionUser,
  apiRequest: Request,
  payload: Record<string, unknown>,
  actor: EventSource,
): Promise<AvoApplyResult> {
  const appName = typeof payload.app === "string" ? payload.app.trim() : "";

  const appId = typeof payload.appId === "string" ? payload.appId.trim() : "";

  const action =
    typeof payload.action === "string" ? payload.action.trim() : "";

  if ((!appName && !appId) || !action) {
    return {
      status: "error",
      message: "app (or appId) and action are required",
    };
  }

  let resolvedId = appId;

  if (!resolvedId && appName) {
    const apps = await services.connectedAppsService.getAppsByApp(appName);
    const app = apps[0];

    if (!app) {
      return {
        status: "error",
        message: `Connected app not found: ${appName}`,
      };
    }

    resolvedId = app._id;
  }

  const requestBody = { ...payload };
  delete requestBody.app;
  delete requestBody.appId;
  delete requestBody.action;
  delete requestBody.title;
  delete requestBody.summary;

  const app = await assertCanAccessConnectedApp(resolvedId!, user);
  const permission = await services.connectedAppsService.getAvoActionPermission(
    resolvedId!,
    action,
    requestBody,
  );

  if (!canInvokeAppProcess(user, withCatalogTarget(app).target, permission)) {
    throw new ConnectedAppRequestError(
      "forbidden",
      undefined,
      403,
      "Forbidden",
    );
  }

  const critical =
    await services.connectedAppsService.getAvoActionCriticalGrant(
      resolvedId!,
      action,
      requestBody,
    );

  if (critical) {
    await assertAndConsumeCritical({
      action: critical.action,
      resourceId: critical.resourceId || resolvedId!,
    });
  }

  const result = await services.connectedAppsService.processAvoAction(
    resolvedId!,
    action,
    requestBody,
    user,
    actor,
    apiRequest,
  );

  if (
    isAppProcessStream(result) ||
    (result instanceof Response && !result.ok)
  ) {
    throw new Error(`App action failed: ${action}`);
  }

  return {
    status: "applied",
    message: `Applied ${action} on ${appName || appId}`,
  };
}
