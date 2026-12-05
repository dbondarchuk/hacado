import { auth } from "@/app/auth";
import { getServicesContainer, getSession, type AppSession } from "@/app/utils";
import { getLoggerFactory } from "@hacado/logger";
import {
  CRITICAL_ACTIONS,
  ELEVATED_SCOPES,
  SensitiveActionError,
  type CriticalAction,
  type ElevatedScope,
  type SensitiveLevel,
  type SensitiveVerifyMethod,
} from "@hacado/types/auth/sensitive-action";
import {
  memberEventSource,
  SENSITIVE_GRANT_REQUESTED_EVENT_TYPE,
  type SensitiveGrantRequestedPayload,
} from "@hacado/types/events";
import { getClientIp } from "@hacado/utils/client-ip";
import { canManageCriticalIntegrations } from "@hacado/utils/sensitive-action-authz";
import { headers } from "next/headers";
import { NextResponse } from "next/server";

export type SensitiveSessionContext = {
  session: AppSession;
  userId: string;
  sessionId: string;
  organizationId: string;
  memberId: string;
  email: string;
  ip: string | null;
  userAgent: string | null;
};

export async function getSensitiveSessionContext(): Promise<SensitiveSessionContext> {
  const session = await getSession();
  const headersList = await headers();
  const nestedSession = (
    session as AppSession & { session?: { id?: string; token?: string } }
  ).session;

  const sessionId =
    nestedSession?.id ||
    nestedSession?.token ||
    (session as { id?: string }).id ||
    (session as { token?: string }).token;

  if (!sessionId) {
    throw new SensitiveActionError("unauthorized", 401);
  }

  if (!session.user.organizationId) {
    throw new SensitiveActionError("unauthorized", 401);
  }

  const { ip } = getClientIp(headersList, { trustNormalizedHeader: true });

  return {
    session,
    userId: session.user.id,
    sessionId,
    organizationId: session.user.organizationId,
    memberId: session.user.memberId,
    email: session.user.email,
    ip,
    userAgent: headersList.get("user-agent"),
  };
}

export function sensitiveErrorResponse(error: unknown) {
  if (error instanceof SensitiveActionError) {
    return NextResponse.json(
      {
        success: false,
        code: error.code,
        error: error.message,
        level: error.level,
        action: error.action,
        scope: error.scope,
      },
      { status: error.status },
    );
  }

  return null;
}

/**
 * Emits `auth.sensitive-grant.requested` (activity + push; critical also email),
 * then throws `needs_reauth` for the client sensitive-action dialog.
 */
export async function throwNeedsReauth(input: {
  level: SensitiveLevel;
  action?: CriticalAction;
  scope?: ElevatedScope;
  resourceId?: string;
}): Promise<never> {
  const logger = getLoggerFactory("SensitiveAction")("throwNeedsReauth");
  const ctx = await getSensitiveSessionContext();
  const services = await getServicesContainer();

  const payload: SensitiveGrantRequestedPayload = {
    level: input.level,
    action: input.action,
    scope: input.scope,
    resourceId: input.resourceId,
    actorName: ctx.session.user.name || ctx.email,
    actorEmail: ctx.email,
  };

  try {
    await services.eventService.emit(
      SENSITIVE_GRANT_REQUESTED_EVENT_TYPE,
      payload,
      memberEventSource(ctx.memberId, {
        ip: ctx.ip,
        userAgent: ctx.userAgent,
      }),
    );
  } catch (error) {
    logger.warn(
      { err: error, level: input.level, action: input.action },
      "Failed to emit sensitive grant requested event",
    );
  }

  throw new SensitiveActionError("needs_reauth", 403, undefined, {
    level: input.level,
    action: input.action,
    scope: input.scope,
  });
}

export async function assertElevatedRefund() {
  const ctx = await getSensitiveSessionContext();
  const services = await getServicesContainer();

  try {
    await services.sensitiveActionService.assertElevated({
      userId: ctx.userId,
      sessionId: ctx.sessionId,
      organizationId: ctx.organizationId,
      scope: "refund",
    });
  } catch (error) {
    if (
      error instanceof SensitiveActionError &&
      error.code === "needs_reauth"
    ) {
      await throwNeedsReauth({
        level: "elevated",
        scope: "refund",
      });
    }

    throw error;
  }

  return ctx;
}

export async function assertAndConsumeCritical(input: {
  action: CriticalAction;
  resourceId?: string;
  operationId?: string;
  requireOwnerAdmin?: boolean;
}) {
  const ctx = await getSensitiveSessionContext();

  if (
    input.requireOwnerAdmin !== false &&
    !canManageCriticalIntegrations(ctx.session.user)
  ) {
    throw new SensitiveActionError("forbidden", 403);
  }

  const services = await getServicesContainer();

  try {
    await services.sensitiveActionService.assertAndConsumeCritical({
      userId: ctx.userId,
      sessionId: ctx.sessionId,
      organizationId: ctx.organizationId,
      action: input.action,
      resourceId: input.resourceId,
      operationId: input.operationId,
    });
  } catch (error) {
    if (
      error instanceof SensitiveActionError &&
      error.code === "needs_reauth"
    ) {
      await throwNeedsReauth({
        level: "critical",
        action: input.action,
        resourceId: input.resourceId,
      });
    }

    throw error;
  }

  return ctx;
}

export async function resolveSensitiveVerifyMethod(
  session: AppSession,
): Promise<SensitiveVerifyMethod> {
  const headersList = await headers();
  const accounts = await auth.api.listUserAccounts({ headers: headersList });
  const hasCredential = accounts?.some(
    (account) => account.providerId === "credential",
  );

  return hasCredential ? "password" : "email_otp";
}

export function parseConfirmBody(body: unknown): {
  level: SensitiveLevel;
  scope?: ElevatedScope;
  action?: CriticalAction;
  resourceId?: string;
  password?: string;
  otp?: string;
  method?: SensitiveVerifyMethod;
} {
  if (!body || typeof body !== "object") {
    throw new SensitiveActionError("invalid_request", 400);
  }

  const data = body as Record<string, unknown>;
  const level = data.level;

  if (level !== "elevated" && level !== "critical") {
    throw new SensitiveActionError("invalid_request", 400);
  }

  const scope =
    typeof data.scope === "string" &&
    (ELEVATED_SCOPES as readonly string[]).includes(data.scope)
      ? (data.scope as ElevatedScope)
      : undefined;

  const action =
    typeof data.action === "string" &&
    (CRITICAL_ACTIONS as readonly string[]).includes(data.action)
      ? (data.action as CriticalAction)
      : undefined;

  // Undefined scope defaults to "refund" at grant issue time.
  if (level === "elevated" && scope !== undefined && scope !== "refund") {
    throw new SensitiveActionError("invalid_request", 400);
  }

  if (level === "critical" && !action) {
    throw new SensitiveActionError("invalid_request", 400);
  }

  return {
    level,
    scope,
    action,
    resourceId:
      typeof data.resourceId === "string" ? data.resourceId : undefined,
    password: typeof data.password === "string" ? data.password : undefined,
    otp: typeof data.otp === "string" ? data.otp : undefined,
    method:
      data.method === "password" || data.method === "email_otp"
        ? data.method
        : undefined,
  };
}

export async function invalidateSensitiveGrantsForSession(input: {
  userId: string;
  sessionId?: string | null;
  organizationId?: string | null;
}) {
  const logger = getLoggerFactory("SensitiveAction")("invalidate");

  if (!input.organizationId) {
    logger.debug(
      { userId: input.userId },
      "No organization for grant invalidate",
    );

    return;
  }

  try {
    const services = await getServicesContainer();

    if (input.sessionId) {
      await services.sensitiveActionService.invalidateSessionGrants({
        userId: input.userId,
        sessionId: input.sessionId,
      });

      return;
    }

    await services.sensitiveActionService.invalidateUserGrants(input.userId);
  } catch (error) {
    logger.error(
      { err: error, userId: input.userId },
      "Grant invalidate failed",
    );
  }
}
