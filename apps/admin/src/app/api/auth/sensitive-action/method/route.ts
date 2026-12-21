import {
  getSensitiveSessionContext,
  resolveSensitiveVerifyMethod,
  sensitiveErrorResponse,
} from "@/lib/auth/sensitive-action";
import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";

/**
 * @openapi
 * tags:
 *   - Authentication
 * summary: Get the sensitive-action verification method
 * description: Requires an authenticated browser session; API keys are not accepted. The email is masked and included only for email OTP verification.
 * responses:
 *   "200":
 *     description: Verification method.
 *     content:
 *       application/json:
 *         schema:
 *           type: object
 *           required:
 *             - success
 *             - method
 *           properties:
 *             success:
 *               const: true
 *             method:
 *               type: string
 *               enum:
 *                 x-hacado-import:
 *                   module: "@hacado/types/auth/sensitive-action"
 *                   export: SENSITIVE_VERIFY_METHODS
 *             email:
 *               type: string
 *   "401":
 *     description: Authentication required.
 *   default:
 *     description: Sensitive-action error.
 */
export async function GET() {
  try {
    const ctx = await getSensitiveSessionContext();
    const method = await resolveSensitiveVerifyMethod(ctx.session);

    return NextResponse.json({
      success: true,
      method,
      email: method === "email_otp" ? maskEmail(ctx.email) : undefined,
    });
  } catch (error) {
    return (
      sensitiveErrorResponse(error) ??
      NextResponse.json(
        { success: false, code: "unauthorized", error: "Unauthorized" },
        { status: 401 },
      )
    );
  }
}

function maskEmail(email: string): string {
  const [local, domain] = email.split("@");

  if (!local || !domain) return email;

  // Short locals would otherwise be fully visible (e.g. "jd***@…").
  if (local.length <= 2) {
    return `***@${domain}`;
  }

  return `${local.slice(0, 2)}***@${domain}`;
}
