import { getActor, getServicesContainer } from "@/app/utils";
import { requirePermission } from "@/lib/auth/require-permission";
import { getLoggerFactory } from "@hacado/logger";
import { customerSchema } from "@hacado/types/customers";
import { okStatus } from "@hacado/types/general";
import { NextRequest, NextResponse } from "next/server";

export const dynamic = "force-dynamic";

/**
 * @openapi
 * operationId: getCustomer
 * tags:
 *   - Customers
 * summary: Get a customer
 * description: Includes deleted customers when the ID matches.
 * responses:
 *   "200":
 *     description: Customer
 *     content:
 *       application/json:
 *         schema:
 *           $ref: "#/components/schemas/Customer"
 *   "400":
 *     description: Invalid request
 *   "401":
 *     description: Missing, invalid, expired, or revoked credentials
 *   "403":
 *     description: The user does not have access
 *   "404":
 *     description: Resource not found
 *   "500":
 *     description: Request failed
 * x-hacado-path-parameters:
 *   - name: id
 *     in: path
 *     required: true
 *     schema:
 *       type: string
 */
export async function GET(
  request: NextRequest,
  { params }: RouteContext<"/api/customers/[id]">,
) {
  const logger = getLoggerFactory("AdminAPI/customers/[id]")("GET");
  const auth = await requirePermission("customer", "read", logger);
  if (!auth.ok) return auth.response;

  const servicesContainer = await getServicesContainer();
  const { id } = await params;

  logger.debug(
    {
      customerId: id,
    },
    "Getting customer by ID",
  );

  try {
    const customer = await servicesContainer.customersService.getCustomer(id, {
      includeDeleted: true,
    });

    if (!customer) {
      logger.warn({ customerId: id }, "Customer not found");
      return NextResponse.json(
        {
          success: false,
          error: "Customer not found",
          code: "customer_not_found",
        },
        { status: 404 },
      );
    }

    logger.debug(
      {
        customerId: id,
        customerName: customer.name,
        customerEmail: customer.email,
      },
      "Successfully retrieved customer",
    );

    return NextResponse.json(customer);
  } catch (error: any) {
    logger.error(
      {
        customerId: id,
        error: error?.message || error?.toString(),
      },
      "Failed to get customer",
    );

    return NextResponse.json(
      {
        success: false,
        error: error?.message || "Failed to get customer",
        code: "get_customer_failed",
      },
      { status: 500 },
    );
  }
}

/**
 * @openapi
 * operationId: updateCustomer
 * tags:
 *   - Customers
 * summary: Update a customer
 * description: Provide the complete customer input, not only changed fields.
 * requestBody:
 *   required: true
 *   content:
 *     application/json:
 *       schema:
 *         $ref: "#/components/schemas/CustomerInput"
 *       example:
 *         name: Alex Example
 *         email: alex@example.com
 *         phone: "+15550123456"
 *         knownNames: []
 *         knownEmails: []
 *         knownPhones: []
 *         requireDeposit: inherit
 * responses:
 *   "200":
 *     description: Success; the JSON response is the string "ok".
 *     content:
 *       application/json:
 *         schema:
 *           type: string
 *           const: ok
 *   "400":
 *     description: Invalid request
 *   "401":
 *     description: Missing, invalid, expired, or revoked credentials
 *   "403":
 *     description: The user does not have access
 *   "500":
 *     description: Request failed
 */
export async function PUT(
  request: NextRequest,
  { params }: RouteContext<"/api/customers/[id]">,
) {
  const logger = getLoggerFactory("AdminAPI/customers/[id]")("PUT");
  const auth = await requirePermission("customer", "update", logger);
  if (!auth.ok) return auth.response;

  const servicesContainer = await getServicesContainer();
  const actor = await getActor();
  const { id } = await params;
  const body = await request.json();

  logger.debug(
    {
      customerId: id,
      customerName: body.name,
      customerEmail: body.email,
    },
    "Updating customer",
  );

  const { data, error, success } = customerSchema.safeParse(body);
  if (!success) {
    logger.warn(
      { error, customerId: id },
      "Invalid customer update model format",
    );

    return NextResponse.json(
      { error, success: false, code: "invalid_request_format" },
      { status: 400 },
    );
  }

  try {
    await servicesContainer.customersService.updateCustomer(id, data, actor);

    logger.debug(
      {
        customerId: id,
        customerName: data.name,
        customerEmail: data.email,
      },
      "Customer updated successfully",
    );

    return NextResponse.json(okStatus);
  } catch (error: any) {
    logger.error(
      {
        customerId: id,
        customerName: data.name,
        customerEmail: data.email,
        error: error?.message || error?.toString(),
      },
      "Failed to update customer",
    );

    return NextResponse.json(
      {
        success: false,
        error: error?.message || "Failed to update customer",
        code: "update_customer_failed",
      },
      { status: 500 },
    );
  }
}

/**
 * @openapi
 * operationId: deleteCustomer
 * tags:
 *   - Customers
 * summary: Delete a customer
 * responses:
 *   "200":
 *     description: Success; the JSON response is the string "ok".
 *     content:
 *       application/json:
 *         schema:
 *           type: string
 *           const: ok
 *   "400":
 *     description: Invalid request
 *   "401":
 *     description: Missing, invalid, expired, or revoked credentials
 *   "403":
 *     description: The user does not have access
 *   "404":
 *     description: Resource not found
 *   "500":
 *     description: Request failed
 */
export async function DELETE(
  request: NextRequest,
  { params }: RouteContext<"/api/customers/[id]">,
) {
  const logger = getLoggerFactory("AdminAPI/customers/[id]")("DELETE");
  const auth = await requirePermission("customer", "delete", logger);
  if (!auth.ok) return auth.response;

  const servicesContainer = await getServicesContainer();
  const actor = await getActor();
  const { id } = await params;

  logger.debug(
    {
      customerId: id,
    },
    "Deleting customer",
  );

  try {
    const customer = await servicesContainer.customersService.deleteCustomer(
      id,
      actor,
    );

    if (!customer) {
      logger.warn({ customerId: id }, "Customer not found for deletion");
      return NextResponse.json(
        {
          success: false,
          error: "Customer not found",
          code: "customer_not_found",
        },
        { status: 404 },
      );
    }

    logger.debug(
      {
        customerId: id,
        customerName: customer.name,
        customerEmail: customer.email,
      },
      "Customer deleted successfully",
    );

    return NextResponse.json(okStatus);
  } catch (error: any) {
    logger.error(
      {
        customerId: id,
        error: error?.message || error?.toString(),
      },
      "Failed to delete customer",
    );

    return NextResponse.json(
      {
        success: false,
        error: error?.message || "Failed to delete customer",
        code: "delete_customer_failed",
      },
      { status: 500 },
    );
  }
}
