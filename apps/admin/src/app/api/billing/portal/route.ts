import { createPolarBillingPortalSession } from "@/app/api/billing/portal/billing-portal";
import { requirePermission } from "@/lib/auth/require-permission";
import { getLoggerFactory } from "@hacado/logger";
import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";

/**
 * @openapi
 * tags:
 *   - Billing
 * summary: Create a billing portal session
 * description: Creates a billing portal session for the current organization.
 * responses:
 *   "200":
 *     description: Billing portal URL.
 *     content:
 *       application/json:
 *         schema:
 *           type: object
 *           required:
 *             - success
 *             - url
 *           properties:
 *             success:
 *               const: true
 *             url:
 *               type: string
 *   "400":
 *     description: Unable to create the billing portal session.
 *   "401":
 *     description: Authentication required.
 */
export async function GET() {
  const logger = getLoggerFactory("AdminAPI/billing/portal")("GET");
  const permission = await requirePermission("billing", "manage", logger);
  if (!permission.ok) return permission.response;

  const result = await createPolarBillingPortalSession();
  if (!result.ok) {
    const status = result.code === "unauthorized" ? 401 : 400;
    return NextResponse.json({ success: false, code: result.code }, { status });
  }

  return NextResponse.json({ success: true, url: result.url });
}
