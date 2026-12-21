import { teamsSearchParamsLoader } from "@hacado/api-sdk/admin/search-params/teams";
import { NextRequest, NextResponse } from "next/server";
import { getTeamServices } from "../_utils";

export const dynamic = "force-dynamic";

/**
 * @openapi
 * tags:
 *   - Teams
 * summary: List team members
 * parameters:
 *   - name: page
 *     in: query
 *     description: One-based page number.
 *     schema:
 *       type: integer
 *       default: 1
 *   - name: limit
 *     in: query
 *     description: Page size.
 *     schema:
 *       type: integer
 *       default: 10
 *   - name: search
 *     in: query
 *     description: Search text.
 *     schema:
 *       type: string
 *   - name: sort
 *     in: query
 *     description: JSON array of sort options.
 *     schema:
 *       type: string
 *   - name: priorityId
 *     in: query
 *     description: Comma-separated IDs to prioritize.
 *     schema:
 *       type: string
 *   - name: status
 *     in: query
 *     description: Comma-separated member statuses; defaults to active.
 *     schema:
 *       type: string
 *   - name: role
 *     in: query
 *     description: Comma-separated roles.
 *     schema:
 *       type: string
 *   - name: start
 *     in: query
 *     description: Start date.
 *     schema:
 *       type: string
 *       format: date-time
 *   - name: end
 *     in: query
 *     description: End date.
 *     schema:
 *       type: string
 *       format: date-time
 * responses:
 *   "200":
 *     description: A page of team members.
 *     content:
 *       application/json:
 *         schema:
 *           type: object
 *           properties:
 *             items:
 *               type: array
 *               items:
 *                 $ref: "#/components/schemas/MemberResponse"
 *             total:
 *               type: integer
 *           additionalProperties: true
 */
export async function GET(request: NextRequest) {
  const servicesContainer = await getTeamServices();
  const searchParams = await teamsSearchParamsLoader(request);

  const page = searchParams.page;
  const search = searchParams.search ?? undefined;
  const limit = searchParams.limit;
  const sort = searchParams.sort;
  const offset = (page - 1) * limit;
  const priorityIds = searchParams.priorityId ?? undefined;
  const status = searchParams.status ?? undefined;
  const role = searchParams.role ?? undefined;
  const start = searchParams.start ?? undefined;
  const end = searchParams.end ?? undefined;

  const res = await servicesContainer.teamService.listMembers({
    offset,
    limit,
    search,
    sort,
    priorityIds,
    status,
    role: role ?? undefined,
    start,
    end,
  });

  return NextResponse.json(res);
}
