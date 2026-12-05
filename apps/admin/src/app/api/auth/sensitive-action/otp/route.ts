import { getServicesContainer } from "@/app/utils";
import { getMemberLanguageForUser } from "@/lib/auth/member-language";
import {
  getSensitiveSessionContext,
  parseConfirmBody,
  resolveSensitiveVerifyMethod,
  sensitiveErrorResponse,
} from "@/lib/auth/sensitive-action";
import { sendEmail } from "@/utils/email/send-email";
import { getLoggerFactory } from "@hacado/logger";
import { SensitiveActionError } from "@hacado/types/auth/sensitive-action";
import { canManageCriticalIntegrations } from "@hacado/utils/sensitive-action-authz";
import { NextRequest, NextResponse } from "next/server";

export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
  const logger = getLoggerFactory("AdminAPI/sensitive-action-otp")("POST");

  try {
    const ctx = await getSensitiveSessionContext();
    const method = await resolveSensitiveVerifyMethod(ctx.session);

    if (method !== "email_otp") {
      throw new SensitiveActionError("invalid_request", 400);
    }

    const body = parseConfirmBody(await request.json());

    if (
      body.level === "critical" &&
      !canManageCriticalIntegrations(ctx.session.user)
    ) {
      throw new SensitiveActionError("forbidden", 403);
    }

    const services = await getServicesContainer();

    await services.sensitiveActionService.createSensitiveOtpChallenge({
      userId: ctx.userId,
      sessionId: ctx.sessionId,
      organizationId: ctx.organizationId,
      email: ctx.email,
      level: body.level,
      scope: body.scope,
      action: body.action,
      resourceId: body.resourceId,
    });

    const otp = await services.sensitiveActionService.takeSensitiveOtpPlaintext(
      {
        userId: ctx.userId,
        sessionId: ctx.sessionId,
        organizationId: ctx.organizationId,
        level: body.level,
        scope: body.scope,
        action: body.action,
        resourceId: body.resourceId,
      },
    );

    if (!otp) {
      throw new SensitiveActionError("redis_unavailable", 503);
    }

    const language = await getMemberLanguageForUser(
      ctx.userId,
      ctx.organizationId,
    );

    await sendEmail("sensitiveActionOtp", ctx.email, language, {
      name: ctx.session.user.name || ctx.email,
      otp,
    });

    logger.info(
      {
        userId: ctx.userId,
        level: body.level,
        action: body.action,
        scope: body.scope,
        ip: ctx.ip,
      },
      "Sensitive action OTP sent",
    );

    return NextResponse.json({ success: true });
  } catch (error) {
    const response = sensitiveErrorResponse(error);

    if (response) return response;

    logger.error({ err: error }, "Failed to send sensitive OTP");
    return NextResponse.json(
      { success: false, code: "error", error: "Failed to send code" },
      { status: 500 },
    );
  }
}
