import { getActor, getServicesContainer, getSession } from "@/app/utils";
import { requireCanUpdateAppointment } from "@/lib/auth/require-appointment-update";
import { getLoggerFactory } from "@hacado/logger";
import { IPaymentLinkProvider } from "@hacado/types/apps";
import { PaymentLinkPayment } from "@hacado/types/booking";
import { hasPermission } from "@hacado/utils/permissions";
import { NextRequest, NextResponse } from "next/server";

/**
 * @openapi
 * tags:
 *   - Payments
 * summary: Cancel a payment link
 * description: The payment link must be pending. Requires permission to update the related appointment, or customer update or billing manage permission for a payment without an appointment.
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
 */
export async function POST(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const logger = getLoggerFactory("AdminAPI/payments/[id]/payment-link/cancel")(
    "POST",
  );

  const actor = await getActor();
  const servicesContainer = await getServicesContainer();
  const session = await getSession();
  const { id: paymentId } = await params;

  logger.debug({ paymentId }, "Cancelling payment link");

  const payment = await servicesContainer.paymentsService.getPayment(paymentId);

  if (!payment) {
    logger.warn({ paymentId }, "Payment not found");
    return NextResponse.json(
      {
        success: false,
        error: "Payment not found",
        code: "payment_not_found",
      },
      { status: 404 },
    );
  }

  if (payment.method !== "payment-link" || payment.status !== "pending") {
    logger.warn(
      { paymentId, method: payment.method, status: payment.status },
      "Payment is not a pending payment link",
    );

    return NextResponse.json(
      {
        success: false,
        error: "Payment is not a pending payment link",
        code: "invalid_payment_link_state",
      },
      { status: 400 },
    );
  }

  if (payment.appointmentId) {
    const auth = await requireCanUpdateAppointment(
      payment.appointmentId,
      logger,
    );

    if (!auth.ok) return auth.response;
  } else {
    const user = session?.user;
    if (!user?.id) {
      logger.warn("Unauthorized");
      return NextResponse.json(
        { success: false, code: "unauthorized", error: "Unauthorized" },
        { status: 401 },
      );
    }

    if (
      !hasPermission(user, "customer", "update") &&
      !hasPermission(user, "billing", "manage")
    ) {
      logger.warn({ role: user.role }, "Forbidden");
      return NextResponse.json(
        { success: false, code: "forbidden", error: "Forbidden" },
        { status: 403 },
      );
    }
  }

  const paymentLinkPayment = payment as PaymentLinkPayment;
  const { app, service } =
    await servicesContainer.connectedAppsService.getAppService<IPaymentLinkProvider>(
      paymentLinkPayment.appId,
    );

  if (typeof service.cancelPaymentLink === "function") {
    await service.cancelPaymentLink(app, payment);
  }

  const updatedPayment = await servicesContainer.paymentsService.updatePayment(
    payment._id,
    { status: "cancelled" },
    actor,
  );

  logger.debug({ paymentId }, "Payment link cancelled successfully");

  return NextResponse.json(updatedPayment);
}
