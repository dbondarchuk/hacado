import { getServicesContainer, getUser } from "@/app/utils";
import { requireCanReadAppointment } from "@/lib/auth/require-appointment-read";
import { requirePermission } from "@/lib/auth/require-permission";
import { getLoggerFactory } from "@hacado/logger";
import { hasPermission } from "@hacado/utils/permissions";
import { NextRequest, NextResponse } from "next/server";

export const dynamic = "force-dynamic";

/**
 * @openapi
 * tags:
 *   - Payments
 * summary: Get a payment
 * responses:
 *   "200":
 *     description: Payment.
 *     content:
 *       application/json:
 *         schema:
 *           $ref: "#/components/schemas/PaymentResponse"
 *   "404":
 *     description: Payment or related record not found.
 *   "500":
 *     description: Could not get payment.
 */
export async function GET(
  request: NextRequest,
  { params }: RouteContext<"/api/payments/[id]">,
) {
  const logger = getLoggerFactory("AdminAPI/payments/[id]")("GET");
  const servicesContainer = await getServicesContainer();
  const { id } = await params;

  logger.debug(
    {
      paymentId: id,
    },
    "Getting payment by ID",
  );

  try {
    const payment = await servicesContainer.paymentsService.getPayment(id);

    if (!payment) {
      logger.warn({ paymentId: id }, "Payment not found");
      return NextResponse.json(
        {
          success: false,
          error: "Payment not found",
          code: "payment_not_found",
        },
        { status: 404 },
      );
    }

    const user = await getUser();
    if (!hasPermission(user, "billing", "read")) {
      const permission = payment.appointmentId
        ? await requireCanReadAppointment(payment.appointmentId, logger)
        : await requirePermission("customer", "read", logger);

      if (!permission.ok) return permission.response;
    }

    logger.debug(
      {
        paymentId: id,
      },
      "Successfully retrieved payment",
    );

    return NextResponse.json(payment);
  } catch (error: any) {
    logger.error(
      {
        paymentId: id,
        error: error?.message || error?.toString(),
      },
      "Failed to get payment",
    );

    return NextResponse.json(
      {
        success: false,
        error: error?.message || "Failed to get payment",
        code: "get_payment_failed",
      },
      { status: 500 },
    );
  }
}
