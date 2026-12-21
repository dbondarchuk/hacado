import { getActor, getServicesContainer } from "@/app/utils";
import { requirePermission } from "@/lib/auth/require-permission";
import { getLoggerFactory } from "@hacado/logger";
import { fieldSchema } from "@hacado/types/booking";
import { okStatus } from "@hacado/types/general";
import { NextRequest, NextResponse } from "next/server";

export const dynamic = "force-dynamic";

/**
 * @openapi
 * tags:
 *   - Catalog Fields
 * summary: Get a service field
 * responses:
 *   "200":
 *     description: The service field.
 *     content:
 *       application/json:
 *         schema:
 *           $ref: "#/components/schemas/CatalogFieldResponse"
 *   "404":
 *     description: Not found.
 *   "500":
 *     description: The operation failed.
 * x-hacado-components:
 *   CatalogFieldInput:
 *     x-zod-schema:
 *       module: "@hacado/types/booking"
 *       export: fieldSchema
 */
export async function GET(
  request: NextRequest,
  { params }: RouteContext<"/api/catalog/fields/[id]">,
) {
  const logger = getLoggerFactory("AdminAPI/catalog/fields/[id]")("GET");
  let id: string | undefined;

  try {
    const servicesContainer = await getServicesContainer();
    id = (await params).id;

    logger.debug(
      {
        fieldId: id,
      },
      "Getting service field by ID",
    );

    const field = await servicesContainer.catalogService.getField(id);

    if (!field) {
      logger.warn({ fieldId: id }, "Service field not found");
      return NextResponse.json(
        {
          success: false,
          error: "Service field not found",
          code: "service_field_not_found",
        },
        { status: 404 },
      );
    }

    logger.debug(
      {
        fieldId: id,
        fieldName: field.name,
        fieldType: field.type,
      },
      "Successfully retrieved service field",
    );

    return NextResponse.json(field);
  } catch (error: any) {
    logger.error(
      {
        fieldId: id,
        error: error?.message || error?.toString(),
      },
      "Failed to get service field",
    );

    return NextResponse.json(
      {
        success: false,
        error: error?.message || "Failed to get service field",
        code: "get_service_field_failed",
      },
      { status: 500 },
    );
  }
}

/**
 * @openapi
 * tags:
 *   - Catalog Fields
 * summary: Update a service field
 * description: Requires the service update permission.
 * requestBody:
 *   required: true
 *   content:
 *     application/json:
 *       schema:
 *         $ref: "#/components/schemas/CatalogFieldInput"
 * responses:
 *   "200":
 *     description: Updated.
 *     content:
 *       application/json:
 *         schema:
 *           type: string
 *           enum:
 *             - ok
 *   "400":
 *     description: Invalid request or missing required input.
 *   "401":
 *     description: Authentication required.
 *   "403":
 *     description: Insufficient permission.
 *   "500":
 *     description: The operation failed.
 */
export async function PUT(
  request: NextRequest,
  { params }: RouteContext<"/api/catalog/fields/[id]">,
) {
  const logger = getLoggerFactory("AdminAPI/catalog/fields/[id]")("PUT");
  const auth = await requirePermission("service", "update", logger);
  if (!auth.ok) return auth.response;

  const actor = await getActor();
  const servicesContainer = await getServicesContainer();
  const { id } = await params;
  const body = await request.json();

  logger.debug(
    {
      fieldId: id,
      fieldName: body.name,
      fieldType: body.type,
    },
    "Updating service field",
  );

  const { data, error, success } = fieldSchema.safeParse(body);
  if (!success) {
    logger.warn(
      { error, fieldId: id },
      "Invalid service field update model format",
    );

    return NextResponse.json(
      { error, success: false, code: "invalid_request_format" },
      { status: 400 },
    );
  }

  try {
    await servicesContainer.catalogService.updateField(id, data, actor);

    logger.debug(
      {
        fieldId: id,
        fieldName: data.name,
        fieldType: data.type,
      },
      "Service field updated successfully",
    );

    return NextResponse.json(okStatus);
  } catch (error: any) {
    logger.error(
      {
        fieldId: id,
        fieldName: data.name,
        fieldType: data.type,
        error: error?.message || error?.toString(),
      },
      "Failed to update service field",
    );

    return NextResponse.json(
      {
        success: false,
        error: error?.message || "Failed to update service field",
        code: "update_service_field_failed",
      },
      { status: 500 },
    );
  }
}

/**
 * @openapi
 * tags:
 *   - Catalog Fields
 * summary: Delete a service field
 * description: Requires the service delete permission.
 * responses:
 *   "200":
 *     description: Deleted service field.
 *     content:
 *       application/json:
 *         schema:
 *           $ref: "#/components/schemas/CatalogFieldResponse"
 *   "401":
 *     description: Authentication required.
 *   "403":
 *     description: Insufficient permission.
 *   "404":
 *     description: Not found.
 *   "500":
 *     description: The operation failed.
 */
export async function DELETE(
  request: NextRequest,
  { params }: RouteContext<"/api/catalog/fields/[id]">,
) {
  const logger = getLoggerFactory("AdminAPI/catalog/fields/[id]")("DELETE");
  const auth = await requirePermission("service", "delete", logger);
  if (!auth.ok) return auth.response;

  const actor = await getActor();
  const servicesContainer = await getServicesContainer();
  const { id } = await params;

  logger.debug(
    {
      fieldId: id,
    },
    "Deleting service field",
  );

  try {
    const field = await servicesContainer.catalogService.deleteField(id, actor);

    if (!field) {
      logger.warn({ fieldId: id }, "Service field not found for deletion");
      return NextResponse.json(
        {
          success: false,
          error: "Service field not found",
          code: "service_field_not_found",
        },
        { status: 404 },
      );
    }

    logger.debug(
      {
        fieldId: id,
        fieldName: field.name,
        fieldType: field.type,
      },
      "Service field deleted successfully",
    );

    return NextResponse.json(field);
  } catch (error: any) {
    logger.error(
      {
        fieldId: id,
        error: error?.message || error?.toString(),
      },
      "Failed to delete service field",
    );

    return NextResponse.json(
      {
        success: false,
        error: error?.message || "Failed to delete service field",
        code: "delete_service_field_failed",
      },
      { status: 500 },
    );
  }
}
