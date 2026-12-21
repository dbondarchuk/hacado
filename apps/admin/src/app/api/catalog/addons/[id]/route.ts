import { getActor, getServicesContainer } from "@/app/utils";
import { requirePermission } from "@/lib/auth/require-permission";
import { getLoggerFactory } from "@hacado/logger";
import { appointmentAddonSchema } from "@hacado/types/booking";
import { okStatus } from "@hacado/types/general";
import { NextRequest, NextResponse } from "next/server";

export const dynamic = "force-dynamic";

/**
 * @openapi
 * tags:
 *   - Catalog Addons
 * summary: Get a service addon
 * responses:
 *   "200":
 *     description: The service addon.
 *     content:
 *       application/json:
 *         schema:
 *           $ref: "#/components/schemas/CatalogAddonResponse"
 *   "404":
 *     description: Not found.
 *   "500":
 *     description: The operation failed.
 * x-hacado-components:
 *   CatalogAddonInput:
 *     x-zod-schema:
 *       module: "@hacado/types/booking"
 *       export: appointmentAddonSchema
 */
export async function GET(
  request: NextRequest,
  { params }: RouteContext<"/api/catalog/addons/[id]">,
) {
  const logger = getLoggerFactory("AdminAPI/catalog/addons/[id]")("GET");
  let id: string | undefined;

  try {
    const servicesContainer = await getServicesContainer();
    id = (await params).id;

    logger.debug(
      {
        addonId: id,
      },
      "Getting service addon by ID",
    );

    const addon = await servicesContainer.catalogService.getAddon(id);

    if (!addon) {
      logger.warn({ addonId: id }, "Service addon not found");
      return NextResponse.json(
        {
          success: false,
          error: "Service addon not found",
          code: "service_addon_not_found",
        },
        { status: 404 },
      );
    }

    logger.debug(
      {
        addonId: id,
        addonName: addon.name,
      },
      "Successfully retrieved service addon",
    );

    return NextResponse.json(addon);
  } catch (error: any) {
    logger.error(
      {
        addonId: id,
        error: error?.message || error?.toString(),
      },
      "Failed to get service addon",
    );

    return NextResponse.json(
      {
        success: false,
        error: error?.message || "Failed to get service addon",
        code: "get_service_addon_failed",
      },
      { status: 500 },
    );
  }
}

/**
 * @openapi
 * tags:
 *   - Catalog Addons
 * summary: Update a service addon
 * description: Requires the service update permission.
 * requestBody:
 *   required: true
 *   content:
 *     application/json:
 *       schema:
 *         $ref: "#/components/schemas/CatalogAddonInput"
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
  { params }: RouteContext<"/api/catalog/addons/[id]">,
) {
  const logger = getLoggerFactory("AdminAPI/catalog/addons/[id]")("PUT");
  const auth = await requirePermission("service", "update", logger);
  if (!auth.ok) return auth.response;

  const actor = await getActor();
  const servicesContainer = await getServicesContainer();
  const { id } = await params;
  const body = await request.json();

  logger.debug(
    {
      addonId: id,
      addonName: body.name,
    },
    "Updating service addon",
  );

  const { data, error, success } = appointmentAddonSchema.safeParse(body);
  if (!success) {
    logger.warn(
      { error, addonId: id },
      "Invalid service addon update model format",
    );

    return NextResponse.json(
      { error, success: false, code: "invalid_request_format" },
      { status: 400 },
    );
  }

  try {
    await servicesContainer.catalogService.updateAddon(id, data, actor);

    logger.debug(
      {
        addonId: id,
        addonName: data.name,
      },
      "Service addon updated successfully",
    );

    return NextResponse.json(okStatus);
  } catch (error: any) {
    logger.error(
      {
        addonId: id,
        addonName: data.name,
        error: error?.message || error?.toString(),
      },
      "Failed to update service addon",
    );

    return NextResponse.json(
      {
        success: false,
        error: error?.message || "Failed to update service addon",
        code: "update_service_addon_failed",
      },
      { status: 500 },
    );
  }
}

/**
 * @openapi
 * tags:
 *   - Catalog Addons
 * summary: Delete a service addon
 * description: Requires the service delete permission.
 * responses:
 *   "200":
 *     description: Deleted service addon.
 *     content:
 *       application/json:
 *         schema:
 *           $ref: "#/components/schemas/CatalogAddonResponse"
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
  { params }: RouteContext<"/api/catalog/addons/[id]">,
) {
  const logger = getLoggerFactory("AdminAPI/catalog/addons/[id]")("DELETE");
  const auth = await requirePermission("service", "delete", logger);
  if (!auth.ok) return auth.response;

  const actor = await getActor();
  const servicesContainer = await getServicesContainer();
  const { id } = await params;

  logger.debug(
    {
      addonId: id,
    },
    "Deleting service addon",
  );

  try {
    const addon = await servicesContainer.catalogService.deleteAddon(id, actor);

    if (!addon) {
      logger.warn({ addonId: id }, "Service addon not found for deletion");
      return NextResponse.json(
        {
          success: false,
          error: "Service addon not found",
          code: "service_addon_not_found",
        },
        { status: 404 },
      );
    }

    logger.debug(
      {
        addonId: id,
        addonName: addon.name,
      },
      "Service addon deleted successfully",
    );

    return NextResponse.json(addon);
  } catch (error: any) {
    logger.error(
      {
        addonId: id,
        error: error?.message || error?.toString(),
      },
      "Failed to delete service addon",
    );

    return NextResponse.json(
      {
        success: false,
        error: error?.message || "Failed to delete service addon",
        code: "delete_service_addon_failed",
      },
      { status: 500 },
    );
  }
}
