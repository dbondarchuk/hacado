import {
  APP_PROCESS_SSE_DONE,
  APP_PROCESS_SSE_ERROR,
  AppScope,
  ConnectedApp,
  ConnectedAppStatusWithText,
  ConnectedAppUninstallResult,
  type AppProcessSseDonePayload,
  type AppProcessSseErrorPayload,
} from "@hacado/types/apps";
import { okStatus } from "@hacado/types/general";
import { parseSseChunk } from "@hacado/utils/sse";
import { AdminApiError, fetchAdminApi } from "./utils";

export class AppProcessStreamError extends Error {
  constructor(
    message: string,
    public readonly code?: string,
    public readonly data?: unknown,
  ) {
    super(message);
    this.name = "AppProcessStreamError";
  }
}

export class NeedsReauthError extends Error {
  constructor(
    public readonly action?: string,
    public readonly level?: string,
    public readonly resourceId?: string,
  ) {
    super("needs_reauth");
    this.name = "NeedsReauthError";
  }
}

export async function throwIfNeedsReauth(
  error: unknown,
  resourceId?: string,
): Promise<never> {
  if (error instanceof AdminApiError) {
    const body = (await error.response.json().catch(() => null)) as {
      code?: string;
      action?: string;
      level?: string;
    } | null;

    if (body?.code === "needs_reauth") {
      throw new NeedsReauthError(body.action, body.level, resourceId);
    }
  }

  throw error;
}

export const addNewApp = async (type: string) => {
  console.debug("Adding new app", {
    type,
  });

  const response = await fetchAdminApi("/apps", {
    method: "POST",
    body: JSON.stringify({ type }),
  });

  const data = await response.json<string>();
  console.debug("New app added successfully", {
    type,
    appId: data,
  });

  return data;
};

export const getAppStatus = async (appId: string) => {
  console.debug("Getting app status", {
    appId,
  });

  const response = await fetchAdminApi(`/apps/${appId}/status`, {
    method: "GET",
  });

  const data = await response.json<ConnectedApp>();
  console.debug("App status retrieved", {
    appId,
    status: data?.status,
  });

  return data;
};

export const setAppStatus = async (
  appId: string,
  status: ConnectedAppStatusWithText,
) => {
  console.debug("Setting app status", {
    appId,
    status: status.status,
    statusText: status.statusText,
  });

  const response = await fetchAdminApi(`/apps/${appId}/status`, {
    method: "PATCH",
    body: JSON.stringify(status),
  });

  const data = await response.json<typeof okStatus>();
  console.debug("App status updated", {
    appId,
    status: status.status,
    statusText: status.statusText,
  });

  return data;
};

export const getAppLoginUrl = async (appId: string) => {
  console.debug("Requesting app login URL", {
    appId,
  });

  try {
    const response = await fetchAdminApi(`/apps/${appId}/login-url`, {
      method: "GET",
    });

    const data = await response.json<string>();
    console.debug("App login URL retrieved", {
      appId,
      hasUrl: !!data,
    });

    return data;
  } catch (error) {
    return throwIfNeedsReauth(error, appId);
  }
};

export const callAdminApp = async <TResponse = unknown>(
  appId: string,
  route: string,
  options: {
    method?: "GET" | "POST" | "PUT" | "PATCH" | "DELETE";
    data?: unknown;
    query?: Record<string, unknown>;
    cache?: RequestCache;
  } = {},
): Promise<TResponse> => {
  try {
    if (options.method === "GET" && options.data !== undefined) {
      throw new Error("GET requests use query parameters, not a request body");
    }

    const query = new URLSearchParams();
    for (const [key, value] of Object.entries(options.query ?? {})) {
      if (value === undefined || value === null) continue;

      query.set(
        key,
        typeof value === "object" ? JSON.stringify(value) : String(value),
      );
    }

    const queryString = query.toString();
    const response = await fetchAdminApi(
      `/apps/${appId}/admin/${route.replace(/^\/+/, "")}${queryString ? `?${queryString}` : ""}`,
      {
        method: options.method ?? "POST",
        ...(options.method === "GET"
          ? { cache: options.cache ?? "no-store" }
          : {}),
        ...(options.data === undefined || options.method === "GET"
          ? {}
          : { body: JSON.stringify(options.data) }),
      },
    );

    return await response.json<TResponse>();
  } catch (error) {
    return throwIfNeedsReauth(error, appId);
  }
};

export type ProcessRequestStreamOptions = {
  requestId?: string;
  signal?: AbortSignal;
  /** Called for every non-terminal SSE event (opaque to the platform). */
  onEvent?: (event: string, data: unknown) => void;
};

export const callAdminAppStream = async <TResponse = unknown>(
  appId: string,
  route: string,
  data: unknown,
  options?: ProcessRequestStreamOptions,
): Promise<TResponse> =>
  callAdminAppStreamAt(appId, `/${route.replace(/^\/+/, "")}`, data, options);

async function callAdminAppStreamAt<TResponse = unknown>(
  appId: string,
  route: string,
  data: unknown,
  options?: ProcessRequestStreamOptions,
): Promise<TResponse> {
  const requestId = options?.requestId ?? crypto.randomUUID();
  console.debug("Processing app request (SSE)", {
    requestId,
    appId,
    hasData: !!data,
  });

  let response: Awaited<ReturnType<typeof fetchAdminApi>>;

  try {
    response = await fetchAdminApi(`/apps/${appId}/admin${route}`, {
      method: "POST",
      headers: {
        Accept: "text/event-stream",
        "Content-Type": "application/json",
        "x-avo-request-id": requestId,
      },
      body: JSON.stringify(data),
      signal: options?.signal,
    });
  } catch (error) {
    return throwIfNeedsReauth(error, appId);
  }

  if (!response.body) {
    throw new Error("App process stream returned an empty body");
  }

  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";
  let donePayload: TResponse | undefined;
  let sawDone = false;
  let streamError: AppProcessSseErrorPayload | null = null;

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;

    buffer += decoder.decode(value, { stream: true });
    const parsed = parseSseChunk(buffer);
    buffer = parsed.rest;

    for (const frame of parsed.events) {
      let payload: unknown = undefined;
      if (frame.data.length) {
        try {
          payload = JSON.parse(frame.data);
        } catch {
          payload = frame.data;
        }
      }

      if (frame.event === APP_PROCESS_SSE_DONE) {
        const typed = payload as AppProcessSseDonePayload<TResponse>;
        donePayload = typed?.data as TResponse;
        sawDone = true;
        continue;
      }

      if (frame.event === APP_PROCESS_SSE_ERROR) {
        streamError = (payload ?? {
          message: "App process stream failed",
        }) as AppProcessSseErrorPayload;

        continue;
      }

      options?.onEvent?.(frame.event, payload);
    }
  }

  if (streamError) {
    throw new AppProcessStreamError(
      streamError.message || "App process stream failed",
      streamError.code,
      streamError.data,
    );
  }

  if (!sawDone) {
    throw new AppProcessStreamError(
      "App process stream ended without a done event",
    );
  }

  console.debug("App request stream completed", { appId, requestId });
  return donePayload as TResponse;
}

export const callStaticAdminApp = async <TResponse = unknown>(
  appName: string,
  route: string,
  options: { method?: "GET" | "POST"; data?: unknown } = {},
): Promise<TResponse> => {
  const response = await fetchAdminApi(
    `/apps/static/${appName}/admin/${route.replace(/^\/+/, "")}`,
    {
      method: options.method ?? "POST",
      ...(options.method === "GET" ? { cache: "no-store" as const } : {}),
      ...(options.data === undefined
        ? {}
        : { body: JSON.stringify(options.data) }),
    },
  );

  return response.json<TResponse>();
};

export const deleteApp = async (appId: string) => {
  console.debug("Deleting app", {
    appId,
  });

  try {
    const response = await fetchAdminApi(`/apps/${appId}`, {
      method: "DELETE",
    });

    const data = await response.json<ConnectedAppUninstallResult>();
    console.debug("App deleted", {
      appId,
      success: data.success,
      code: data.code,
    });

    return data;
  } catch (error) {
    return throwIfNeedsReauth(error, appId);
  }
};

export const getAppData = async (appId: string) => {
  console.debug("Getting app data", {
    appId,
  });

  const response = await fetchAdminApi(`/apps/${appId}/data`, {
    method: "GET",
  });

  const data = await response.json<any>();
  console.debug("App data retrieved", {
    appId,
    hasData: !!data,
  });

  return data;
};

export const getAppsByScope = async (...scope: AppScope[]) => {
  console.debug("Getting apps by scope", {
    scope,
  });

  const scopeParams = scope.map((s) => `scope=${s}`).join("&");
  const response = await fetchAdminApi(`/apps/by/scope?${scopeParams}`, {
    method: "GET",
  });

  const data = await response.json<ConnectedApp[]>();
  console.debug("Apps by scope retrieved", {
    scope,
    count: data.length,
  });

  return data;
};

export const getAppsByName = async (appName: string) => {
  console.debug("Getting apps by name", {
    appName,
  });

  const response = await fetchAdminApi(`/apps/by/name?name=${appName}`, {
    method: "GET",
  });

  const data = await response.json<ConnectedApp[]>();
  console.debug("Apps by name retrieved", {
    appName,
    count: data.length,
  });

  return data;
};

export const getApp = async (appId: string) => {
  console.debug("Getting app", {
    appId,
  });

  const response = await fetchAdminApi(`/apps/${appId}`, {
    method: "GET",
  });

  const data = await response.json<ConnectedApp>();
  console.debug("App retrieved", {
    appId,
    appName: data.name,
  });

  return data;
};

export const getApps = async () => {
  console.debug("Getting all apps");

  const response = await fetchAdminApi("/apps", {
    method: "GET",
  });

  const data = await response.json<ConnectedApp[]>();
  console.debug("All apps retrieved", {
    count: data.length,
  });

  return data;
};
