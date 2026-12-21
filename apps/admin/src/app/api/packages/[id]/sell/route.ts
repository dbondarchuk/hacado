import { getActor, getServicesContainer } from "@/app/utils";
import { requirePermission } from "@/lib/auth/require-permission";
import { requireSubscriptionFeature } from "@/lib/billing/subscription-feature-guard";
import { getLoggerFactory } from "@hacado/logger";
import { PackageError } from "@hacado/types/booking";
import { zObjectId } from "@hacado/types/utils";
import { NextRequest, NextResponse } from "next/server";
import * as z from "zod";

const schema = z.object({
  customerId: zObjectId(),
  paymentId: zObjectId().optional(),
  paymentIntentId: z.string().optional(),
  price: z.coerce.number<number>().min(0).optional(),
});

/**
 * @openapi
 * tags:
 *   - Packages
 * summary: Sell a package to a customer
 * description: Requires the packages subscription feature and package sell permission. If paymentIntentId is supplied, the package is issued from that payment; otherwise paymentId and price can be supplied for a direct issue.
 * requestBody:
 *   required: true
 *   content:
 *     application/json:
 *       schema:
 *         type: object
 *         required:
 *           - customerId
 *         properties:
 *           customerId:
 *             type: string
 *             description: Customer object ID.
 *           paymentId:
 *             type: string
 *             description: Payment object ID.
 *           paymentIntentId:
 *             type: string
 *           price:
 *             type: number
 *             minimum: 0
 * responses:
 *   "201":
 *     description: Issued customer package.
 *     content:
 *       application/json:
 *         schema:
 *           $ref: "#/components/schemas/CustomerPackageResponse"
 *   "400":
 *     description: Invalid request or operation.
 *   "401":
 *     description: Authentication required.
 *   "402":
 *     description: Subscription upgrade required.
 *   "403":
 *     description: Insufficient permission.
 */
export async function POST(
  request: NextRequest,
  { params }: RouteContext<"/api/packages/[id]/sell">,
) {
  const logger = getLoggerFactory("AdminAPI/packages/[id]/sell")("POST");
  const featureAccess = await requireSubscriptionFeature("packages", logger);
  if (!featureAccess.ok) return featureAccess.response;

  const auth = await requirePermission("package", "sell", logger);
  if (!auth.ok) return auth.response;

  const actor = await getActor();
  const { id } = await params;
  const body = schema.safeParse(await request.json());
  if (!body.success) {
    return NextResponse.json(
      { success: false, code: "invalid_request_format" },
      { status: 400 },
    );
  }

  const servicesContainer = await getServicesContainer();
  try {
    const result = body.data.paymentIntentId
      ? await servicesContainer.packagesService.issueFromPayment({
          packageId: id,
          customerId: body.data.customerId,
          paymentIntentId: body.data.paymentIntentId,
          channel: "admin",
          source: actor,
        })
      : await servicesContainer.packagesService.issue({
          packageId: id,
          customerId: body.data.customerId,
          channel: "admin",
          source: actor,
          paymentId: body.data.paymentId,
          price: body.data.price,
        });

    return NextResponse.json(result, { status: 201 });
  } catch (error: unknown) {
    if (error instanceof PackageError) {
      return NextResponse.json(
        { success: false, code: error.code, error: error.message },
        { status: 400 },
      );
    }

    throw error;
  }
}
