import { getActor, getServicesContainer } from "@/app/utils";
import { requirePermission } from "@/lib/auth/require-permission";
import { customersSearchParamsLoader } from "@hacado/api-sdk/admin/search-params/customers";
import { getLoggerFactory } from "@hacado/logger";
import { customerSchema } from "@hacado/types/customers";
import { NextRequest, NextResponse } from "next/server";

export const dynamic = "force-dynamic";

/**
 * @openapi
 * operationId: listCustomers
 * tags:
 *   - Customers
 * summary: List customers
 * parameters:
 *   - name: page
 *     in: query
 *     description: One-based page number.
 *     schema:
 *       type: integer
 *       default: 1
 *   - name: limit
 *     in: query
 *     description: Number of results per page.
 *     schema:
 *       type: integer
 *       default: 10
 *   - name: search
 *     in: query
 *     schema:
 *       type: string
 *   - name: sort
 *     in: query
 *     description: JSON array of sort options, for example [{"id":"createdAt","desc":true}].
 *     schema:
 *       type: string
 *   - name: priorityId
 *     in: query
 *     description: Comma-separated customer IDs to prioritize.
 *     style: form
 *     explode: false
 *     schema:
 *       type: array
 *       items:
 *         type: string
 * responses:
 *   "200":
 *     description: Customers
 *     content:
 *       application/json:
 *         schema:
 *           type: object
 *           required:
 *             - items
 *             - total
 *           properties:
 *             items:
 *               type: array
 *               items:
 *                 $ref: "#/components/schemas/Customer"
 *             total:
 *               type: integer
 *               minimum: 0
 *   "400":
 *     description: Invalid request
 *   "401":
 *     description: Missing, invalid, expired, or revoked credentials
 *   "403":
 *     description: The user does not have access
 *   "500":
 *     description: Request failed
 * x-hacado-components:
 *   CustomerInput:
 *     x-zod-schema:
 *       module: "@hacado/types/customers"
 *       export: customerSchema
 *   Customer:
 *     description: Customer record. Additional fields may be returned by list and detail endpoints.
 *     allOf:
 *       - $ref: "#/components/schemas/CustomerInput"
 *       - type: object
 *         required:
 *           - _id
 *           - organizationId
 *         properties:
 *           _id:
 *             type: string
 *           organizationId:
 *             type: string
 * x-hacado-tag-descriptions:
 *   Customers: List, retrieve, create, update, and delete customers. Creating or updating a customer requires the complete customer input.
 */
export async function GET(request: NextRequest) {
  const logger = getLoggerFactory("AdminAPI/customers")("GET");
  const auth = await requirePermission("customer", "read", logger);
  if (!auth.ok) return auth.response;

  const servicesContainer = await getServicesContainer();
  logger.debug(
    {
      url: request.url,
      method: request.method,
      searchParams: Object.fromEntries(request.nextUrl.searchParams.entries()),
    },
    "Processing customers API request",
  );

  const searchParams = await customersSearchParamsLoader(request);

  logger.debug(
    {
      searchParams,
    },
    "Parsed search params for customers",
  );

  const page = searchParams.page;
  const search = searchParams.search ?? undefined;
  const limit = searchParams.limit;
  const sort = searchParams.sort;
  const offset = (page - 1) * limit;
  const priorityIds = searchParams.priorityId ?? undefined;

  logger.debug(
    {
      page,
      search,
      limit,
      sort,
      offset,
      priorityIds,
    },
    "Fetching customers with parameters",
  );

  const res = await servicesContainer.customersService.getCustomers({
    offset,
    limit,
    search,
    sort,
    priorityIds,
  });

  logger.debug(
    {
      total: res.total,
      count: res.items.length,
    },
    "Successfully retrieved customers",
  );

  return NextResponse.json(res);
}

/**
 * @openapi
 * operationId: createCustomer
 * tags:
 *   - Customers
 * summary: Create a customer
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
 *   "201":
 *     description: Created customer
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
 *   "500":
 *     description: Request failed
 */
export async function POST(request: NextRequest) {
  const logger = getLoggerFactory("AdminAPI/customers")("POST");
  const auth = await requirePermission("customer", "create", logger);
  if (!auth.ok) return auth.response;

  const servicesContainer = await getServicesContainer();
  const actor = await getActor();
  const body = await request.json();
  const { data, error, success } = customerSchema.safeParse(body);
  if (!success) {
    logger.warn({ error }, "Invalid customer update model format");
    return NextResponse.json(
      { error, success: false, code: "invalid_request_format" },
      { status: 400 },
    );
  }

  try {
    const result = await servicesContainer.customersService.createCustomer(
      data,
      actor,
    );

    return NextResponse.json(result, { status: 201 });
  } catch (error: any) {
    return NextResponse.json(
      {
        success: false,
        error: error?.message || "Failed to create customer",
        code: "create_customer_failed",
      },
      { status: 500 },
    );
  }
}
