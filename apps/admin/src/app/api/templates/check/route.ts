import { getServicesContainer } from "@/app/utils";
import { requirePermission } from "@/lib/auth/require-permission";
import { getLoggerFactory } from "@hacado/logger";
import { NextRequest, NextResponse } from "next/server";

export const dynamic = "force-dynamic";
export const fetchCache = "force-cache";
export const revalidate = 10;

/**
 * @openapi
 * tags:
 *   - Templates
 * summary: Check template name uniqueness
 * parameters:
 *   - name: name
 *     in: query
 *     description: Name to check.
 *     schema:
 *       type: string
 *     required: true
 *   - name: id
 *     in: query
 *     description: Template ID to exclude.
 *     schema:
 *       type: string
 * responses:
 *   "200":
 *     description: Name availability.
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
 */
export async function GET(request: NextRequest) {
  const logger = getLoggerFactory("AdminAPI/templates/check")("GET");
  const permission = await requirePermission(
    "communication",
    "readAll",
    logger,
  );

  if (!permission.ok) return permission.response;

  const servicesContainer = await getServicesContainer();
  logger.debug(
    {
      url: request.url,
      method: request.method,
      searchParams: Object.fromEntries(request.nextUrl.searchParams.entries()),
    },
    "Processing templates check API request",
  );

  const searchParams = request.nextUrl.searchParams;
  const name = searchParams.get("name");
  const id = searchParams.get("id");

  if (!name) {
    logger.warn({ name, id }, "Missing required name parameter");
    return NextResponse.json(
      {
        error: "Name parameter is required",
        code: "missing_required_parameter",
        success: false,
      },
      { status: 400 },
    );
  }

  logger.debug({ name, id }, "Checking template name uniqueness");

  const isUnique = await servicesContainer.templatesService.checkUniqueName(
    name,
    id || undefined,
  );

  logger.debug(
    {
      name,
      id,
      isUnique,
    },
    "Template name uniqueness check completed",
  );

  return NextResponse.json(
    { isUnique },
    {
      headers: new Headers({
        "Cache-Control": "private, max-age=10",
      }),
    },
  );
}
