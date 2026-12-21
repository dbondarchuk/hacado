import { NextRequest, NextResponse } from "next/server";
import { getTeamServices, requireTeamManager } from "../../../_utils";

export const dynamic = "force-dynamic";

type RouteContext = { params: Promise<{ id: string }> };

/**
 * @openapi
 * tags:
 *   - Teams
 * summary: List a member's upcoming appointments
 * description: Requires permission to manage the team.
 * responses:
 *   "200":
 *     description: Upcoming appointments.
 *     content:
 *       application/json:
 *         schema:
 *           type: object
 *           required:
 *             - upcoming
 *           properties:
 *             upcoming:
 *               type: array
 *               items:
 *                 type: object
 *                 required: [_id, dateTime]
 *                 properties:
 *                   _id: { type: string }
 *                   dateTime: { type: string, format: date-time }
 *                   customerName: { type: string }
 *   "401":
 *     description: Authentication required.
 *   "403":
 *     description: Insufficient team permissions.
 */
export async function GET(_request: NextRequest, { params }: RouteContext) {
  const gate = await requireTeamManager(
    "AdminAPI/teams/members/[id]/upcoming-appointments",
    "GET",
  );

  if (!gate.ok) return gate.response;

  const { id } = await params;
  const services = await getTeamServices();
  const upcoming =
    await services.teamService.listUpcomingAppointmentsForMember(id);

  return NextResponse.json({ upcoming });
}
