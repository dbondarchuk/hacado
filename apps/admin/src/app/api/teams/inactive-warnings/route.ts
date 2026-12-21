import { NextResponse } from "next/server";
import { getTeamServices, requireCanReadAllAppointments } from "../_utils";

export const dynamic = "force-dynamic";

/**
 * @openapi
 * tags:
 *   - Teams
 * summary: Get inactive-member appointment warnings
 * description: Users without access to appointments across members receive an empty warnings array.
 * responses:
 *   "200":
 *     description: Warnings.
 *     content:
 *       application/json:
 *         schema:
 *           type: object
 *           required:
 *             - ok
 *             - warnings
 *           properties:
 *             ok:
 *               const: true
 *             warnings:
 *               type: array
 *               items:
 *                 type: object
 *                 required: [memberId, memberName, count]
 *                 properties:
 *                   memberId: { type: string }
 *                   memberName: { type: string }
 *                   count: { type: integer }
 *   "401":
 *     description: Authentication required.
 */
export async function GET() {
  const gate = await requireCanReadAllAppointments(
    "AdminAPI/teams/inactive-warnings",
    "GET",
  );

  if (!gate.ok) return gate.response;
  if (gate.skip) {
    return NextResponse.json({ ok: true, warnings: [] });
  }

  const services = await getTeamServices();
  const warnings =
    await services.teamService.hasUpcomingAppointmentsOnInactiveMembers();

  return NextResponse.json({ ok: true, warnings });
}
