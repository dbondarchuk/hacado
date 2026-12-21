import { getServicesContainer } from "@/app/utils";
import { requirePermission } from "@/lib/auth/require-permission";
import { getLoggerFactory } from "@hacado/logger";
import { NextRequest, NextResponse } from "next/server";

export const dynamic = "force-dynamic";

/**
 * @openapi
 * tags:
 *   - Activity
 * summary: List activity event types
 * description: Returns distinct event types. Requires the activity read permission.
 * parameters:
 *   - name: page
 *     in: query
 *     schema:
 *       type: integer
 *       minimum: 1
 *       default: 1
 *   - name: limit
 *     in: query
 *     schema:
 *       type: integer
 *       minimum: 1
 *       maximum: 50
 *       default: 10
 *   - name: search
 *     in: query
 *     schema:
 *       type: string
 * responses:
 *   "200":
 *     description: A page of matching event types.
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
 *                 type: string
 *             total:
 *               type: integer
 *   "401":
 *     description: Authentication required.
 *   "403":
 *     description: The member lacks activity read permission.
 */
export async function GET(request: NextRequest) {
  const logger = getLoggerFactory("AdminAPI/activities/event-types")("GET");
  const auth = await requirePermission("activity", "read", logger);
  if (!auth.ok) return auth.response;

  const servicesContainer = await getServicesContainer();

  const page = Math.max(
    1,
    Number(request.nextUrl.searchParams.get("page")) || 1,
  );

  const limit = Math.min(
    50,
    Math.max(1, Number(request.nextUrl.searchParams.get("limit")) || 10),
  );

  const search = request.nextUrl.searchParams.get("search") ?? undefined;
  const offset = (page - 1) * limit;

  const { items, total } =
    await servicesContainer.activityService.getDistinctEventTypes({
      search,
      offset,
      limit,
    });

  auth.logger.debug(
    { total, count: items.length },
    "Listed distinct event types",
  );

  return NextResponse.json({ items, total });
}
