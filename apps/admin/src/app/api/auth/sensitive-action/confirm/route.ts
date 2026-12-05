import { auth } from "@/app/auth";
import { getServicesContainer } from "@/app/utils";
import {
  getSensitiveSessionContext,
  parseConfirmBody,
  resolveSensitiveVerifyMethod,
  sensitiveErrorResponse,
} from "@/lib/auth/sensitive-action";
import { getLoggerFactory } from "@hacado/logger";
import { SensitiveActionError } from "@hacado/types/auth/sensitive-action";
import { canManageCriticalIntegrations } from "@hacado/utils/sensitive-action-authz";
import { headers } from "next/headers";
import { NextRequest, NextResponse } from "next/server";

export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
  const logger = getLoggerFactory("AdminAPI/sensitive-action-confirm")("POST");

  try {
    const ctx = await getSensitiveSessionContext();
    const body = parseConfirmBody(await request.json());
    const method = await resolveSensitiveVerifyMethod(ctx.session);
    const services = await getServicesContainer();

    if (method === "password") {
      if (!body.password) {
        throw new SensitiveActionError("invalid_request", 400);
      }

      const headersList = await headers();

      try {
        await auth.api.verifyPassword({
          body: { password: body.password },
          headers: headersList,
        });
      } catch {
        throw new SensitiveActionError("unauthorized", 401, "invalid_password");
      }
    } else {
      if (!body.otp) {
        throw new SensitiveActionError("invalid_request", 400);
      }

      await services.sensitiveActionService.verifySensitiveOtp({
        userId: ctx.userId,
        sessionId: ctx.sessionId,
        organizationId: ctx.organizationId,
        otp: body.otp,
        level: body.level,
        scope: body.scope,
        action: body.action,
        resourceId: body.resourceId,
      });
    }

    if (body.level === "elevated") {
      await services.sensitiveActionService.issueElevatedGrant({
        userId: ctx.userId,
        sessionId: ctx.sessionId,
        organizationId: ctx.organizationId,
        scope: body.scope ?? "refund",
        method,
      });
    } else {
      const action = body.action;

      if (!action) {
        throw new SensitiveActionError("invalid_request", 400);
      }

      if (!canManageCriticalIntegrations(ctx.session.user)) {
        throw new SensitiveActionError("forbidden", 403);
      }

      await services.sensitiveActionService.issueCriticalGrant({
        userId: ctx.userId,
        sessionId: ctx.sessionId,
        organizationId: ctx.organizationId,
        action,
        resourceId: body.resourceId,
        method,
      });

      if (action === "payment-reconnect" && body.resourceId) {
        await services.sensitiveActionService.allowOAuthReconnect({
          userId: ctx.userId,
          sessionId: ctx.sessionId,
          organizationId: ctx.organizationId,
          appId: body.resourceId,
        });

        logger.info(
          {
            userId: ctx.userId,
            appId: body.resourceId,
            ip: ctx.ip,
          },
          "OAuth reconnect allow issued",
        );
      }
    }

    logger.info(
      {
        userId: ctx.userId,
        level: body.level,
        action: body.action,
        scope: body.scope,
        method,
        ip: ctx.ip,
      },
      "Sensitive action grant issued",
    );

    return NextResponse.json({
      success: true,
      level: body.level,
      action: body.action,
      scope: body.scope,
    });
  } catch (error) {
    const response = sensitiveErrorResponse(error);

    if (response) return response;

    logger.error({ err: error }, "Failed to confirm sensitive action");
    return NextResponse.json(
      { success: false, code: "error", error: "Confirmation failed" },
      { status: 500 },
    );
  }
}
