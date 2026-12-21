import { getServicesContainer } from "@/app/utils";
import { requirePermission } from "@/lib/auth/require-permission";
import { getLoggerFactory } from "@hacado/logger";
import { okStatus } from "@hacado/types/general";
import { zNonEmptyString } from "@hacado/types/utils";
import { NextRequest, NextResponse } from "next/server";
import * as z from "zod";

const mergeCustomersSchema = z.object({
  targetId: zNonEmptyString("Target ID is required"),
  ids: z
    .array(zNonEmptyString("ID is required"))
    .min(1, "At least one ID is required"),
});

/**
 * @openapi
 * tags:
 *   - Customers
 * summary: Merge customers
 * description: Requires customer merge permission. Merges the supplied customers into the target customer.
 * requestBody:
 *   required: true
 *   content:
 *     application/json:
 *       schema:
 *         type: object
 *         required:
 *           - targetId
 *           - ids
 *         properties:
 *           targetId:
 *             type: string
 *             minLength: 1
 *           ids:
 *             type: array
 *             minItems: 1
 *             items:
 *               type: string
 *               minLength: 1
 * responses:
 *   "200":
 *     description: Merged.
 *     content:
 *       application/json:
 *         schema:
 *           type: string
 *           const: ok
 *   "400":
 *     description: Invalid request.
 *   "401":
 *     description: Authentication required.
 *   "403":
 *     description: Insufficient permission.
 *   "500":
 *     description: The operation failed.
 */
export async function POST(request: NextRequest) {
  const logger = getLoggerFactory("AdminAPI/customers/merge")("POST");
  const auth = await requirePermission("customer", "merge", logger);
  if (!auth.ok) return auth.response;

  const servicesContainer = await getServicesContainer();
  const body = await request.json();

  logger.debug(
    {
      targetId: body.targetId,
      customerIds: body.ids,
      count: body.ids?.length || 0,
    },
    "Processing merge customers request",
  );

  const { data, error, success } = mergeCustomersSchema.safeParse(body);
  if (!success) {
    logger.warn({ error }, "Invalid merge customers request format");
    return NextResponse.json(
      { error, success: false, code: "invalid_request_format" },
      { status: 400 },
    );
  }

  try {
    await servicesContainer.customersService.mergeCustomers(
      data.targetId,
      data.ids,
    );

    logger.debug(
      {
        targetId: data.targetId,
        customerIds: data.ids,
        count: data.ids.length,
      },
      "Customers merged successfully",
    );

    return NextResponse.json(okStatus);
  } catch (error: any) {
    logger.error(
      {
        targetId: data.targetId,
        customerIds: data.ids,
        count: data.ids.length,
        error: error?.message || error?.toString(),
      },
      "Failed to merge customers",
    );

    return NextResponse.json(
      {
        success: false,
        error: error?.message || "Failed to merge customers",
        code: "merge_customers_failed",
      },
      { status: 500 },
    );
  }
}
