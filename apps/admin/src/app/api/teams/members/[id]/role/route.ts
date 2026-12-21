import { getActor } from "@/app/utils";
import type { UserRole } from "@hacado/types/users";
import { NextRequest, NextResponse } from "next/server";
import * as z from "zod";
import { getTeamServices, requireTeamManager } from "../../../_utils";

export const dynamic = "force-dynamic";

type RouteContext = { params: Promise<{ id: string }> };

const roleSchema = z.object({
  role: z.enum(["admin", "coordinator", "staff"]),
});

/**
 * @openapi
 * tags:
 *   - Teams
 * summary: Change a member role
 * description: Requires permission to manage the team.
 * requestBody:
 *   required: true
 *   content:
 *     application/json:
 *       schema:
 *         type: object
 *         required:
 *           - role
 *         properties:
 *           role:
 *             type: string
 *             enum:
 *               - admin
 *               - coordinator
 *               - staff
 * responses:
 *   "200":
 *     description: Role updated.
 *     content:
 *       application/json:
 *         schema:
 *           type: object
 *           required:
 *             - ok
 *           properties:
 *             ok:
 *               const: true
 *   "400":
 *     description: Invalid role or update failed.
 *   "401":
 *     description: Authentication required.
 *   "403":
 *     description: Insufficient team permissions.
 */
export async function PUT(request: NextRequest, { params }: RouteContext) {
  const gate = await requireTeamManager(
    "AdminAPI/teams/members/[id]/role",
    "PUT",
  );

  if (!gate.ok) return gate.response;

  const { id } = await params;
  const body = await request.json();
  const parsed = roleSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { success: false, code: "invalid_input", error: "Invalid input" },
      { status: 400 },
    );
  }

  const services = await getTeamServices();
  const actor = await getActor();
  const updated = await services.teamService.updateMemberRole(
    id,
    parsed.data.role as Exclude<UserRole, "owner">,
    actor,
  );

  if (!updated) {
    return NextResponse.json(
      { success: false, code: "update_failed", error: "Failed to update role" },
      { status: 400 },
    );
  }

  return NextResponse.json({ ok: true });
}
