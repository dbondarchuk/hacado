import { getServicesContainer } from "@/app/utils";
import { requirePermission } from "@/lib/auth/require-permission";
import { customerConsentPhone } from "@/lib/customer-sms-consent";
import { getLoggerFactory } from "@hacado/logger";
import { NextRequest, NextResponse } from "next/server";

export const dynamic = "force-dynamic";

const customerResponse = async (id: string) => {
  const services = await getServicesContainer();
  const customer = await services.customersService.getCustomer(id);
  return { services, customer };
};

/**
 * @openapi
 * tags:
 *   - Customers
 * summary: Get customer SMS consent
 * description: Requires customer read permission. Defaults to the customer's primary phone; the phone must belong to the customer.
 * parameters:
 *   - name: phone
 *     in: query
 *     schema:
 *       type: string
 * responses:
 *   "200":
 *     description: Current SMS consent status.
 *     content:
 *       application/json:
 *         schema:
 *           type: object
 *           required:
 *             - consented
 *             - optedOut
 *           properties:
 *             consented:
 *               type: boolean
 *             optedOut:
 *               type: boolean
 *   "400":
 *     description: Phone does not belong to the customer.
 *   "401":
 *     description: Authentication required.
 *   "403":
 *     description: Insufficient permission.
 *   "404":
 *     description: Customer not found.
 */
export async function GET(
  request: NextRequest,
  { params }: RouteContext<"/api/customers/[id]/sms-consent">,
) {
  const logger = getLoggerFactory("AdminAPI/customers/[id]/sms-consent")("GET");
  const auth = await requirePermission("customer", "read", logger);
  if (!auth.ok) return auth.response;

  const { id } = await params;
  const { services, customer } = await customerResponse(id);
  if (!customer) {
    return NextResponse.json(
      {
        success: false,
        error: "Customer not found",
        code: "customer_not_found",
      },
      { status: 404 },
    );
  }

  const phone = customerConsentPhone(
    customer,
    request.nextUrl.searchParams.get("phone"),
  );

  if (!phone) {
    return NextResponse.json(
      {
        success: false,
        error: "Phone does not belong to this customer",
        code: "phone_not_found",
      },
      { status: 400 },
    );
  }

  const status =
    await services.smsConsentService.getCustomerSmsConsentStatus(phone);

  return NextResponse.json(status);
}

/**
 * @openapi
 * tags:
 *   - Customers
 * summary: Record customer SMS consent
 * description: Requires customer update permission. Defaults to the customer's primary phone. Only the boolean true records consent; omitted or other values record no consent.
 * requestBody:
 *   content:
 *     application/json:
 *       schema:
 *         type: object
 *         properties:
 *           phone:
 *             type: string
 *           consented:
 *             type: boolean
 * responses:
 *   "200":
 *     description: Current SMS consent status.
 *     content:
 *       application/json:
 *         schema:
 *           type: object
 *           required:
 *             - consented
 *             - optedOut
 *           properties:
 *             consented:
 *               type: boolean
 *             optedOut:
 *               type: boolean
 *   "400":
 *     description: Phone does not belong to the customer.
 *   "401":
 *     description: Authentication required.
 *   "403":
 *     description: Insufficient permission.
 *   "404":
 *     description: Customer not found.
 */
export async function POST(
  request: NextRequest,
  { params }: RouteContext<"/api/customers/[id]/sms-consent">,
) {
  const logger = getLoggerFactory("AdminAPI/customers/[id]/sms-consent")(
    "POST",
  );

  const auth = await requirePermission("customer", "update", logger);
  if (!auth.ok) return auth.response;

  const { id } = await params;
  const { services, customer } = await customerResponse(id);
  if (!customer) {
    return NextResponse.json(
      {
        success: false,
        error: "Customer not found",
        code: "customer_not_found",
      },
      { status: 404 },
    );
  }

  const json = await request.json().catch(() => null);
  const requestedPhone = typeof json?.phone === "string" ? json.phone : null;
  const phone = customerConsentPhone(customer, requestedPhone);
  if (!phone) {
    return NextResponse.json(
      {
        success: false,
        error: "Phone does not belong to this customer",
        code: "phone_not_found",
      },
      { status: 400 },
    );
  }

  const consented = json?.consented === true;
  const forwardedFor = request.headers.get("x-forwarded-for");

  await services.smsConsentService.recordCustomerSmsConsent({
    phone,
    consented,
    source: "owner_attested",
    ip: forwardedFor?.split(",")[0]?.trim() || undefined,
  });

  const status =
    await services.smsConsentService.getCustomerSmsConsentStatus(phone);

  logger.info(
    { customerId: id, consented: status.consented },
    "SMS consent updated",
  );

  return NextResponse.json(status);
}
