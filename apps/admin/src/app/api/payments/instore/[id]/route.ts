import { getActor, getServicesContainer } from "@/app/utils";
import { requireCanUpdateAppointment } from "@/lib/auth/require-appointment-update";
import { requirePermission } from "@/lib/auth/require-permission";
import { getLoggerFactory } from "@hacado/logger";
import { inStorePaymentUpdateModelSchema } from "@hacado/types/booking";
import { NextRequest, NextResponse } from "next/server";

/**
 * @openapi
 * tags:
 *   - Payments
 * summary: Update an in-store payment
 * description: Appointment payments require permission to update the appointment. Online, gift-card, payment-link, and non-updatable payments cannot be updated.
 * requestBody:
 *   required: true
 *   content:
 *     application/json:
 *       schema:
 *         $ref: "#/components/schemas/InStorePaymentInput"
 * responses:
 *   "200":
 *     description: Updated payment.
 *     content:
 *       application/json:
 *         schema:
 *           $ref: "#/components/schemas/PaymentResponse"
 *   "400":
 *     description: Invalid request or payment state.
 *   "401":
 *     description: Authentication required.
 *   "403":
 *     description: Insufficient permission or required feature unavailable.
 *   "404":
 *     description: Payment or related record not found.
 * x-hacado-components:
 *   InStorePaymentInput:
 *     x-zod-schema:
 *       module: "@hacado/types/booking"
 *       export: inStorePaymentUpdateModelSchema
 */
export async function PUT(
  request: NextRequest,
  { params }: RouteContext<"/api/payments/instore/[id]">,
) {
  const logger = getLoggerFactory("AdminAPI/payments/instore/[id]")("PUT");
  const servicesContainer = await getServicesContainer();
  const actor = await getActor();
  const id = (await params).id;
  logger.debug(
    {
      url: request.url,
      method: request.method,
      id,
    },
    "Processing update instore payments API request",
  );

  const body = await request.json();

  const {
    data: update,
    success,
    error,
  } = inStorePaymentUpdateModelSchema.safeParse(body);

  if (!success || !update) {
    logger.warn("Invalid request format");
    return NextResponse.json(
      { success: false, error, code: "invalid_request_format" },
      { status: 400 },
    );
  }

  const payment = await servicesContainer.paymentsService.getPayment(id);
  if (!payment) {
    logger.error({ paymentId: id }, "Payment not found");
    return NextResponse.json(
      { success: false, error: "Payment not found", code: "payment_not_found" },
      { status: 404 },
    );
  }

  if (payment.appointmentId) {
    const auth = await requireCanUpdateAppointment(
      payment.appointmentId,
      logger,
    );

    if (!auth.ok) return auth.response;
  } else {
    const auth = await requirePermission("customer", "update", logger);
    if (!auth.ok) return auth.response;
  }

  if (
    update.customerId !== payment.customerId ||
    update.method === "gift-card" ||
    (update.appointmentId !== undefined &&
      update.appointmentId !== payment.appointmentId)
  ) {
    return NextResponse.json(
      {
        success: false,
        code: "forbidden",
        error: "Cannot change the payment's associated records",
      },
      { status: 403 },
    );
  }

  if (
    payment.method === "online" ||
    payment.method === "gift-card" ||
    payment.method === "payment-link"
  ) {
    logger.error({ paymentId: id }, "Cannot update online payment");
    return NextResponse.json(
      {
        success: false,
        error: "Cannot update online payment",
        code: "cannot_update_online_payment",
      },
      { status: 400 },
    );
  }

  if ("disableUpdate" in payment && payment.disableUpdate) {
    logger.error({ paymentId: id }, "Cannot update amount for this payment");
    return NextResponse.json(
      {
        success: false,
        error: "Cannot update amount for this payment",
        code: "cannot_update_amount_for_this_payment",
      },
      { status: 400 },
    );
  }

  logger.debug(
    { paymentId: id, update },
    "Updating in-store appointment payment",
  );

  const result = await servicesContainer.paymentsService.updatePayment(
    id,
    update,
    actor,
  );

  logger.debug(
    { paymentId: id, update },
    "In-store appointment payment added successfully",
  );

  return NextResponse.json(result, { status: 200 });
}

/**
 * @openapi
 * tags:
 *   - Payments
 * summary: Delete an in-store payment
 * description: Appointment payments require permission to update the appointment. Online, gift-card, payment-link, and non-updatable payments cannot be deleted.
 * responses:
 *   "200":
 *     description: Deleted payment.
 *     content:
 *       application/json:
 *         schema:
 *           $ref: "#/components/schemas/PaymentResponse"
 *   "400":
 *     description: Invalid request or payment state.
 *   "401":
 *     description: Authentication required.
 *   "403":
 *     description: Insufficient permission or required feature unavailable.
 *   "404":
 *     description: Payment or related record not found.
 */
export async function DELETE(
  request: NextRequest,
  { params }: RouteContext<"/api/payments/instore/[id]">,
) {
  const logger = getLoggerFactory("AdminAPI/payments/instore/[id]")("DELETE");
  const servicesContainer = await getServicesContainer();
  const actor = await getActor();
  const id = (await params).id;
  logger.debug(
    { url: request.url, method: request.method, id },
    "Processing delete instore payments API request",
  );

  const payment = await servicesContainer.paymentsService.getPayment(id);
  if (!payment) {
    logger.error({ paymentId: id }, "Payment not found");
    return NextResponse.json(
      { success: false, error: "Payment not found", code: "payment_not_found" },
      { status: 404 },
    );
  }

  if (payment.appointmentId) {
    const auth = await requireCanUpdateAppointment(
      payment.appointmentId,
      logger,
    );

    if (!auth.ok) return auth.response;
  } else {
    const auth = await requirePermission("customer", "update", logger);
    if (!auth.ok) return auth.response;
  }

  if (payment.method === "online") {
    logger.error({ paymentId: id }, "Cannot delete online payment");
    return NextResponse.json(
      {
        success: false,
        error: "Cannot delete online payment",
        code: "cannot_delete_online_payment",
      },
      { status: 400 },
    );
  }

  if (payment.method === "gift-card") {
    logger.error({ paymentId: id }, "Cannot delete gift card payment");
    return NextResponse.json(
      {
        success: false,
        error: "Cannot delete gift card payment",
        code: "cannot_delete_gift_card_payment",
      },
      { status: 400 },
    );
  }

  if (payment.method === "payment-link") {
    logger.error({ paymentId: id }, "Cannot delete payment link payment");
    return NextResponse.json(
      {
        success: false,
        error: "Cannot delete payment link payment",
        code: "cannot_delete_payment_link",
      },
      { status: 400 },
    );
  }

  if ("disableUpdate" in payment && payment.disableUpdate) {
    logger.error({ paymentId: id }, "Cannot delete this payment");
    return NextResponse.json(
      {
        success: false,
        error: "Cannot delete this payment",
        code: "cannot_delete_this_payment",
      },
      { status: 400 },
    );
  }

  await servicesContainer.paymentsService.deletePayment(id, actor);

  logger.debug(
    { paymentId: id },
    "In-store appointment payment deleted successfully",
  );

  return NextResponse.json(payment, { status: 200 });
}
