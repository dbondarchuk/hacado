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
 * goes through the same app admin route and permission checks as an API call.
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
  const specialRoutes: Record<string, Record<string, [string, string]>> = {
    "busy-events": { "set-busy-events": ["weeks", "PUT"] },
    "weekly-schedule": { "set-schedules": ["schedules", "PUT"] },
    waitlist: {
      "dismiss-waitlist-entries": ["entries/dismissals", "POST"],
      "create-waitlist-entry": ["entries", "POST"],
    },
    "google-business-profile": {
      push: ["push", "POST"],
      import: ["import", "POST"],
      "set-settings": ["settings", "PUT"],
      "add-photo": ["media", "POST"],
      "delete-photo": ["media-delete", "POST"],
      "create-post": ["posts", "POST"],
      "update-post": ["posts", "PUT"],
      "delete-post": ["posts-delete", "POST"],
    },
  };

  let [route, method] = specialRoutes[app.name]?.[action] ?? [
    action,
    action.includes("patch-")
      ? "PATCH"
      : /(^|-)(update|set)-/.test(action)
        ? "PUT"
        : "POST",
  ];

  let routeBody: unknown = requestBody;
  if (app.name === "waitlist" && action === "create-waitlist-entry") {
    routeBody = requestBody.entry;
  }

  if (app.name === "blog" && action === "create-blog-post") {
    route = "posts";
    method = "POST";
    routeBody = requestBody.post;
  } else if (app.name === "blog" && action === "update-blog-post") {
    route = `posts/${String(requestBody.id ?? "")}`;
    method = "PUT";
    routeBody = requestBody.post;
  } else if (app.name === "forms") {
    switch (action) {
      case "forms-create-form":
        route = "forms";
        method = "POST";
        routeBody = requestBody.form;
        break;
      case "forms-update-form":
        route = `forms/${String(requestBody.id ?? "")}`;
        method = "PUT";
        routeBody = requestBody.form;
        break;
      case "forms-delete-form":
        route = `forms/${String(requestBody.id ?? "")}`;
        method = "DELETE";
        routeBody = undefined;
        break;
      case "forms-set-form-archived":
        route = `forms/${String(requestBody.id ?? "")}`;
        method = "PATCH";
        routeBody = { isArchived: requestBody.isArchived };
        break;
      case "forms-create-response":
        route = `forms/${String(requestBody.formId ?? "")}/responses`;
        method = "POST";
        routeBody = requestBody.update;
        break;
      case "forms-update-form-response":
        route = `responses/${String(requestBody.id ?? "")}`;
        method = "PUT";
        routeBody = requestBody.update;
        break;
    }
  } else if (app.name === "gift-card-studio") {
    switch (action) {
      case "gift-card-studio-create-design":
        route = "designs";
        method = "POST";
        routeBody = requestBody.design;
        break;
      case "gift-card-studio-update-design":
        route = `designs/${String(requestBody.id ?? "")}`;
        method = "PUT";
        routeBody = requestBody.design;
        break;
      case "gift-card-studio-create-purchased-gift-card":
        route = "purchases";
        method = "POST";
        routeBody = requestBody.purchase;
        break;
    }
  } else if (app.name === "appointment-reminders") {
    switch (action) {
      case "create-appointment-reminder":
        route = "reminders";
        method = "POST";
        routeBody = requestBody.appointmentReminder;
        break;
      case "update-appointment-reminder":
        route = `reminders/${String(requestBody.id ?? "")}`;
        method = "PUT";
        routeBody = requestBody.update;
        break;
      case "delete-appointment-reminders":
        route = "reminders/bulk-deletions";
        method = "POST";
        break;
    }
  }

  const slug = route.split("/");
  const headers = new Headers(apiRequest.headers);
  headers.delete("content-length");
  headers.set("Content-Type", "application/json");
  const routedRequest = new Request(apiRequest.url, {
    method,
    headers,
    body: JSON.stringify(routeBody),
    signal: apiRequest.signal,
  });

  const permission = await services.connectedAppsService.getAdminCallPermission(
    resolvedId!,
    slug,
    routedRequest.clone(),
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
    await services.connectedAppsService.getAdminCallCriticalGrant(
      resolvedId!,
      slug,
      routedRequest.clone(),
    );

  if (critical) {
    await assertAndConsumeCritical({
      action: critical.action,
      resourceId: critical.resourceId || resolvedId!,
    });
  }

  const result = await services.connectedAppsService.processAdminCall(
    resolvedId!,
    slug,
    routedRequest,
    user,
    actor,
  );

  if (!result || isAppProcessStream(result) || !result.ok) {
    throw new Error(`App route failed: ${route}`);
  }

  return {
    status: "applied",
    message: `Applied ${action} on ${appName || appId}`,
  };
}
