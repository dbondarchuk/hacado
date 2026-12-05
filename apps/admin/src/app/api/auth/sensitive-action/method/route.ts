import {
  getSensitiveSessionContext,
  resolveSensitiveVerifyMethod,
  sensitiveErrorResponse,
} from "@/lib/auth/sensitive-action";
import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";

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
