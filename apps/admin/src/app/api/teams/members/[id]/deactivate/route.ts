import { getActor } from "@/app/utils";
import type { MemberInactiveReason } from "@hacado/types/users";
import { NextRequest, NextResponse } from "next/server";
import * as z from "zod";
import { getTeamServices, requireTeamManager } from "../../../_utils";

export const dynamic = "force-dynamic";

type RouteContext = { params: Promise<{ id: string }> };

const bodySchema = z.object({
  force: z.boolean().optional(),
});

/**
 * @openapi
 * tags:
 *   - Teams
 * summary: Deactivate a team member
 * description: Requires permission to manage the team.
 * requestBody:
 *   required: false
 *   content:
 *     application/json:
 *       schema:
 *         type: object
 *         properties:
 *           force:
 *             type: boolean
 * responses:
 *   "200":
 *     description: Deactivation result.
 *     content:
 *       application/json:
 *         schema:
 *           oneOf:
 *             - type: object
 *               required: [ok, upcomingAppointmentCount]
 *               properties:
 *                 ok: { const: true }
 *                 upcomingAppointmentCount: { type: integer }
 *             - type: object
 *               required: [ok, code]
 *               properties:
 *                 ok: { const: false }
 *                 code:
 *                   type: string
 *                   enum: [has_upcoming_appointments, not_found, cannot_deactivate_owner]
 *                 upcomingAppointments:
 *                   type: array
 *                   items:
 *                     type: object
 *                     required: [_id, dateTime]
 *                     properties:
 *                       _id: { type: string }
 *                       dateTime: { type: string, format: date-time }
 *                       customerName: { type: string }
 *   "400":
 *     description: Invalid request.
 *   "401":
 *     description: Authentication required.
 *   "403":
 *     description: Insufficient team permissions.
 */
export async function POST(request: NextRequest, { params }: RouteContext) {
  const gate = await requireTeamManager(
    "AdminAPI/teams/members/[id]/deactivate",
    "POST",
  );

  if (!gate.ok) return gate.response;

  const { id } = await params;
  const body = await request.json().catch(() => ({}));
  const parsed = bodySchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { success: false, code: "invalid_input", error: "Invalid input" },
      { status: 400 },
    );
  }

  const services = await getTeamServices();
  const actor = await getActor();
  const result = await services.teamService.deactivateMember(
    id,
    "removed" satisfies MemberInactiveReason,
    actor,
    { force: parsed.data.force },
  );

  return NextResponse.json(result);
}
