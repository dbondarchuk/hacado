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

/**
 * @openapi
 * tags:
 *   - Authentication
 * summary: Send a sensitive-action verification code
 * description: Requires an authenticated browser session and the email_otp verification method. Critical actions require permission to manage critical integrations.
 * requestBody:
 *   required: true
 *   content:
 *     application/json:
 *       schema:
 *         $ref: "#/components/schemas/SensitiveActionInput"
 * responses:
 *   "200":
 *     description: Verification code sent.
 *     content:
 *       application/json:
 *         schema:
 *           type: object
 *           required:
 *             - success
 *           properties:
 *             success:
 *               const: true
 *   "400":
 *     description: Invalid request or verification method.
 *   "401":
 *     description: Authentication or verification failed.
 *   "403":
 *     description: The user cannot manage critical integrations.
 *   "500":
 *     description: Failed to send the verification code.
 *   "503":
 *     description: The verification service is unavailable.
 *   default:
 *     description: Sensitive-action verification error.
 * x-hacado-components:
 *   SensitiveActionInput:
 *     type: object
 *     required:
 *       - level
 *     description: A critical action requires action. Elevated scope defaults to refund. Unknown scope/action values are ignored by the parser.
 *     properties:
 *       level:
 *         type: string
 *         enum:
 *           x-hacado-import:
 *             module: "@hacado/types/auth/sensitive-action"
 *             export: SENSITIVE_LEVELS
 *       scope:
 *         type: string
 *         enum:
 *           x-hacado-import:
 *             module: "@hacado/types/auth/sensitive-action"
 *             export: ELEVATED_SCOPES
 *       action:
 *         type: string
 *         enum:
 *           x-hacado-import:
 *             module: "@hacado/types/auth/sensitive-action"
 *             export: CRITICAL_ACTIONS
 *       resourceId:
 *         type: string
 *       password:
 *         type: string
 *       otp:
 *         type: string
 *       method:
 *         type: string
 *         enum:
 *           x-hacado-import:
 *             module: "@hacado/types/auth/sensitive-action"
 *             export: SENSITIVE_VERIFY_METHODS
 */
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
