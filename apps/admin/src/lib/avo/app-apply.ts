import type { AvoApplyResult } from "@hacado/ai-avo/contracts";
import type { IServicesContainer } from "@hacado/types/services";
import type { SessionUser } from "@hacado/types/users";

/**
 * Thin apply path for installed-app proposals.
 *
 * Apps propose `{ app|appId, action, ...fields }` (kind: generic). Execution
 * always goes through `connectedAppsService.processRequest` — never add
 * per-app / per-action branches here.
 */
export async function applyConnectedAppRequest(
  services: IServicesContainer,
  user: SessionUser,
  apiRequest: Request,
  payload: Record<string, unknown>,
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

  await services.connectedAppsService.processRequest(
    resolvedId!,
    {
      type: action,
      ...requestBody,
    },
    apiRequest,
    user,
  );

  return {
    status: "applied",
    message: `Applied ${action} on ${appName || appId}`,
  };
}
