import { getLoggerFactory } from "@hacado/logger";
import { getClientIp } from "@hacado/utils/client-ip";

const DEBUG_PATHS = new Set([
  "/get-session",
  "/ok",
  "/organization/get-full-organization",
]);

export function isQuietBetterAuthPath(path: string): boolean {
  if (DEBUG_PATHS.has(path)) return true;

  for (const quietPath of DEBUG_PATHS) {
    if (path.endsWith(quietPath) || path.includes(`${quietPath}?`)) {
      return true;
    }
  }

  return false;
}

type AuthLogContext = {
  path?: string;
  method?: string;
  headers?: Headers | null;
  body?: Record<string, unknown> | null;
  query?: Record<string, unknown> | null;
  context?: {
    returned?: unknown;
    newSession?: { user?: { id?: string; email?: string | null } } | null;
    session?: {
      user?: { id?: string; email?: string | null } | null;
      session?: { userId?: string; ipAddress?: string | null } | null;
    } | null;
  };
};

function getAuthLogger(phase: "before" | "after") {
  return getLoggerFactory("BetterAuth")(phase);
}

function getRequestIp(ctx: AuthLogContext): string | null {
  if (ctx.headers) {
    const { ip } = getClientIp(ctx.headers);
    if (ip) return ip;
  }

  const sessionIp = ctx.context?.session?.session?.ipAddress;
  return typeof sessionIp === "string" && sessionIp ? sessionIp : null;
}

function getSafeEmail(body: AuthLogContext["body"]): string | undefined {
  const email = body?.email;
  return typeof email === "string" && email ? email : undefined;
}

function getUserAgent(headers: Headers | null | undefined): string | undefined {
  return headers?.get("user-agent") || undefined;
}

function getReturnedSummary(returned: unknown): {
  ok: boolean;
  errorCode?: string;
  errorMessage?: string;
  status?: number;
} {
  if (!returned || typeof returned !== "object") {
    return { ok: true };
  }

  const error = returned as {
    name?: string;
    status?: string | number;
    statusCode?: number;
    body?: { code?: string; message?: string };
    message?: string;
  };

  const looksLikeApiError =
    error.name === "APIError" ||
    typeof error.statusCode === "number" ||
    (typeof error.status === "string" && !!error.body);

  if (!looksLikeApiError) {
    return { ok: true };
  }

  return {
    ok: false,
    errorCode:
      error.body?.code ||
      (typeof error.status === "string" ? error.status : undefined),
    errorMessage: error.body?.message || error.message,
    status:
      typeof error.statusCode === "number"
        ? error.statusCode
        : typeof error.status === "number"
          ? error.status
          : undefined,
  };
}

function baseFields(ctx: AuthLogContext) {
  const path = ctx.path || "unknown";
  const method =
    ctx.method ||
    (ctx.headers?.get("x-request-method") ?? undefined) ||
    undefined;

  const ip = getRequestIp(ctx);
  const email = getSafeEmail(ctx.body);
  const userAgent = getUserAgent(ctx.headers);

  return {
    path,
    method,
    ip,
    email,
    userAgent,
  };
}

export function logBetterAuthRequestStart(ctx: AuthLogContext): void {
  const fields = baseFields(ctx);
  const logger = getAuthLogger("before");
  const message = "Better Auth request started";

  if (isQuietBetterAuthPath(fields.path)) {
    logger.debug(fields, message);
    return;
  }

  logger.info(fields, message);
}

export function logBetterAuthRequestEnd(ctx: AuthLogContext): void {
  const fields = baseFields(ctx);
  const returned = getReturnedSummary(ctx.context?.returned);
  const userId =
    ctx.context?.newSession?.user?.id ||
    ctx.context?.session?.user?.id ||
    ctx.context?.session?.session?.userId;

  const userEmail =
    ctx.context?.newSession?.user?.email || ctx.context?.session?.user?.email;

  const logger = getAuthLogger("after");
  const payload = {
    ...fields,
    ...returned,
    userId: userId || undefined,
    userEmail: typeof userEmail === "string" ? userEmail : undefined,
  };

  const message = returned.ok
    ? "Better Auth request finished"
    : "Better Auth request failed";

  if (!returned.ok) {
    logger.warn(payload, message);
    return;
  }

  if (isQuietBetterAuthPath(fields.path)) {
    logger.debug(payload, message);
    return;
  }

  logger.info(payload, message);
}
