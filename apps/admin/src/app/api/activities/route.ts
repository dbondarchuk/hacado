import { getServicesContainer } from "@/app/utils";
import { requirePermission } from "@/lib/auth/require-permission";
import { activitiesSearchParamsLoader } from "@hacado/api-sdk/admin/search-params/activities";
import { getLoggerFactory } from "@hacado/logger";
import { NextRequest, NextResponse } from "next/server";

export const dynamic = "force-dynamic";

/**
 * @openapi
 * operationId: listActivities
 * tags:
 *   - Activity
 * summary: List activity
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
 *   - name: start
 *     in: query
 *     description: Start of the activity date range.
 *     schema:
 *       type: string
 *       format: date-time
 *   - name: end
 *     in: query
 *     description: End of the activity date range.
 *     schema:
 *       type: string
 *       format: date-time
 *   - name: eventType
 *     in: query
 *     description: Comma-separated event types.
 *     style: form
 *     explode: false
 *     schema:
 *       type: array
 *       items:
 *         type: string
 *   - name: severity
 *     in: query
 *     description: Comma-separated severities.
 *     style: form
 *     explode: false
 *     schema:
 *       type: array
 *       items:
 *         type: string
 *         enum:
 *           - info
 *           - success
 *           - warning
 *           - error
 *   - name: actor
 *     in: query
 *     description: Comma-separated actor types.
 *     style: form
 *     explode: false
 *     schema:
 *       type: array
 *       items:
 *         type: string
 *         enum:
 *           - system
 *           - member
 *           - customer
 * responses:
 *   "200":
 *     description: Activity records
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
 *                 $ref: "#/components/schemas/Activity"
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
 *   Activity:
 *     x-typescript-schema:
 *       module: "@hacado/types/activity"
 *       export: ActivityListItem
 * x-hacado-tag-descriptions:
 *   Activity: List activity in your organization and filter it by date, event type, severity, or actor.
 */
export async function GET(request: NextRequest) {
  const logger = getLoggerFactory("AdminAPI/activities")("GET");
  const auth = await requirePermission("activity", "read", logger);
  if (!auth.ok) return auth.response;

  const servicesContainer = await getServicesContainer();

  const params = activitiesSearchParamsLoader(request.nextUrl.searchParams);
  const page = params.page;
  const limit = params.limit;
  const offset = (page - 1) * limit;

  const res = await servicesContainer.activityService.getActivities({
    offset,
    limit,
    search: params.search ?? undefined,
    sort: params.sort,
    range:
      params.start || params.end
        ? { start: params.start ?? undefined, end: params.end ?? undefined }
        : undefined,
    eventType: params.eventType?.length ? params.eventType : undefined,
    severity: params.severity?.length ? params.severity : undefined,
    actor: params.actor?.length ? params.actor : undefined,
  });

  auth.logger.debug(
    { total: res.total, count: res.items.length },
    "Listed activities",
  );

  return NextResponse.json(res);
}
