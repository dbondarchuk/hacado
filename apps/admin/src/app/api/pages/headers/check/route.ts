import { getServicesContainer } from "@/app/utils";
import { requirePermission } from "@/lib/auth/require-permission";
import { getLoggerFactory } from "@hacado/logger";
import { NextRequest, NextResponse } from "next/server";

export const dynamic = "force-dynamic";

/**
 * @openapi
 * tags:
 *   - Pages
 * summary: Check page header name availability
 * parameters:
 *   - name: name
 *     in: query
 *     schema:
 *       type: string
 *       minLength: 1
 *     required: true
 *   - name: id
 *     in: query
 *     schema:
 *       type: string
 *     description: Existing record to exclude.
 * responses:
 *   "200":
 *     description: Availability.
 *     content:
 *       application/json:
 *         schema:
 *           type: object
 *           required:
 *             - isUnique
 *           properties:
 *             isUnique:
 *               type: boolean
 *   "400":
 *     description: Invalid request.
 *   "500":
 *     description: The operation failed.
 */
export async function GET(request: NextRequest) {
  const logger = getLoggerFactory("AdminAPI/pages/headers/check")("GET");
  const permission = await requirePermission("page", "read", logger);
  if (!permission.ok) return permission.response;

  const servicesContainer = await getServicesContainer();
  logger.debug(
    {
      url: request.url,
      method: request.method,
      searchParams: Object.fromEntries(request.nextUrl.searchParams.entries()),
    },
    "Processing page header name check request",
  );

  const searchParams = request.nextUrl.searchParams;
  const name = searchParams.get("name");
  const id = searchParams.get("id");

  if (!name) {
    logger.warn({ name }, "Missing required name parameter");
    return NextResponse.json(
      {
        success: false,
        error: "Name is required",
        code: "missing_name_parameter",
      },
      { status: 400 },
    );
  }

  logger.debug(
    {
      name,
      id,
    },
    "Checking page header name uniqueness",
  );

  try {
    const isUnique =
      await servicesContainer.pagesService.checkUniquePageHeaderName(
        name,
        id || undefined,
      );

    logger.debug(
      {
        name,
        id,
        isUnique,
      },
      "Page header name uniqueness check completed",
    );

    return NextResponse.json({ isUnique });
  } catch (error: any) {
    logger.error(
      {
        name,
        id,
        error: error?.message || error?.toString(),
      },
      "Failed to check page header name uniqueness",
    );

    return NextResponse.json(
      {
        success: false,
        error: error?.message || "Failed to check name uniqueness",
        code: "check_name_failed",
      },
      { status: 500 },
    );
  }
}
