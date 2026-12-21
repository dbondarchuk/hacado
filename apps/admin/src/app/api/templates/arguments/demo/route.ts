import { buildDemoTemplateArguments } from "@/app/api/templates/demo-arguments";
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
 * summary: Get demo template arguments
 * parameters:
 *   - name: noAppointment
 *     in: query
 *     description: Set to true to omit the demo appointment.
 *     schema:
 *       type: boolean
 *       default: false
 * responses:
 *   "200":
 *     description: Demo template arguments.
 *     content:
 *       application/json:
 *         schema:
 *           $ref: "#/components/schemas/TemplateArgumentsResponse"
 */
export async function GET(request: NextRequest) {
  const logger = getLoggerFactory("AdminAPI/templates-arguments-demo")("GET");
  const permission = await requirePermission(
    "communication",
    "readAll",
    logger,
  );

  if (!permission.ok) return permission.response;

  logger.debug(
    {
      url: request.url,
      method: request.method,
      searchParams: Object.fromEntries(request.nextUrl.searchParams.entries()),
    },
    "Processing templates arguments demo API request",
  );

  const searchParams = request.nextUrl.searchParams;
  const demoArguments = await buildDemoTemplateArguments({
    includeAppointment: searchParams.get("noAppointment") !== "true",
  });

  logger.debug({}, "Successfully retrieved demo template arguments");

  const headers = new Headers();
  headers.append("Cache-Control", "private, max-age=10");

  return NextResponse.json(demoArguments, { headers });
}
