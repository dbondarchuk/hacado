import { getActor, getServicesContainer } from "@/app/utils";
import {
  assertElevatedRefund,
  sensitiveErrorResponse,
} from "@/lib/auth/sensitive-action";
import { refundPaymentSchema } from "@hacado/api-sdk/admin/schemas/payments";
import { getLoggerFactory } from "@hacado/logger";
import { NextRequest, NextResponse } from "next/server";

/**
 * @openapi
 * tags:
 *   - Payments
 * summary: Refund a payment
 * description: Requires an elevated refund grant. Supply a unique idempotencyKey for each refund and reuse it with the same amount when retrying. Without a client-supplied key, a retry cannot be linked to the original request. Uncertain requests reserve the amount; requests older than 12 hours require reconciliation before retrying.
 * requestBody:
 *   required: true
 *   content:
 *     application/json:
 *       schema:
 *         $ref: "#/components/schemas/RefundPaymentInput"
 * responses:
 *   "201":
 *     description: Refunded payment.
 *     content:
 *       application/json:
 *         schema:
 *           type: object
 *           properties:
 *             success:
 *               const: true
 *             payment:
 *               $ref: "#/components/schemas/PaymentResponse"
 *   "400":
 *     description: Invalid request or payment state.
 *   "409":
 *     description: Idempotency key conflict, expired request, or insufficient unreserved balance.
 *   default:
 *     description: Refund or sensitive-action error.
 * x-hacado-components:
 *   RefundPaymentInput:
 *     x-zod-schema:
 *       module: "@hacado/api-sdk/admin/schemas/payments"
 *       export: refundPaymentSchema
 */
export async function POST(
  request: NextRequest,
  { params }: RouteContext<"/api/payments/[id]/refund">,
) {
  const logger = getLoggerFactory("AdminAPI/payment-refund")("POST");

  try {
    await assertElevatedRefund();
  } catch (error) {
    const response = sensitiveErrorResponse(error);

    if (response) return response;

    throw error;
  }

  const servicesContainer = await getServicesContainer();
  const actor = await getActor();
  const { id: paymentId } = await params;

  const body = await request.json();
  const { success, error, data } = refundPaymentSchema.safeParse(body);

  if (!success) {
    logger.warn("Invalid request format");
    return NextResponse.json({ success: false, error }, { status: 400 });
  }

  const { amount, idempotencyKey } = data;

  logger.debug(
    {
      url: request.url,
      method: request.method,
      paymentId,
      amount,
      idempotencyKey,
    },
    "Processing payment refund request",
  );

  const result = await servicesContainer.paymentsService.refundPayment(
    paymentId,
    amount,
    actor,
    { idempotencyKey },
  );

  if (!result.success) {
    logger.warn(
      {
        paymentId,
        amount,
        error: result.error,
        status: result.status,
      },
      "Payment refund failed",
    );

    return NextResponse.json(
      {
        success: false,
        error: result.error,
        code: result.error,
        idempotencyKey: result.idempotencyKey,
      },
      { status: result.status },
    );
  }

  if (result.updatedPayment.appointmentId) {
    logger.debug(
      {
        appointmentId: result.updatedPayment.appointmentId,
      },
      "Adding appointment history",
    );

    await servicesContainer.bookingService.addAppointmentHistory(
      {
        type: "paymentRefunded",
        data: {
          payment: {
            id: result.updatedPayment._id,
            amount: result.updatedPayment.amount,
            status: result.updatedPayment.status,
            method: result.updatedPayment.method,
            type: result.updatedPayment.type,
            appName:
              "appName" in result.updatedPayment
                ? result.updatedPayment.appName
                : undefined,
            externalId:
              "externalId" in result.updatedPayment
                ? result.updatedPayment.externalId
                : undefined,
          },
          refundedAmount: amount,
          totalRefunded:
            result.updatedPayment.refunds?.reduce(
              (acc, refund) => acc + refund.amount,
              0,
            ) || 0,
        },
        appointmentId: result.updatedPayment.appointmentId,
      },
      { idempotencyKey: result.operationId },
    );
  }

  logger.debug(
    {
      paymentId,
      success: result.success,
    },
    "Payment refund successful",
  );

  return NextResponse.json(
    { success: true, payment: result.updatedPayment },
    { status: 201 },
  );
}
