import { auth } from "@/app/auth";
import { NextRequest, NextResponse } from "next/server";
import { requireTeamManager } from "../../_utils";

export const dynamic = "force-dynamic";

type RouteContext = { params: Promise<{ id: string }> };

/**
 * @openapi
 * tags:
 *   - Teams
 * summary: Cancel an invitation
 * description: Requires permission to manage the team.
 * responses:
 *   "200":
 *     description: Invitation cancelled.
 *     content:
 *       application/json:
 *         schema:
 *           type: object
 *           required:
 *             - ok
 *           properties:
 *             ok:
 *               const: true
 *   "401":
 *     description: Authentication required.
 *   "403":
 *     description: Insufficient team permissions.
 *   "500":
 *     description: Cancellation failed.
 */
export async function DELETE(request: NextRequest, { params }: RouteContext) {
  const gate = await requireTeamManager(
    "AdminAPI/teams/invitations/[id]",
    "DELETE",
  );

  if (!gate.ok) return gate.response;

  const { id } = await params;
  try {
    await auth.api.cancelInvitation({
      body: { invitationId: id },
      headers: request.headers,
    });

    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json(
      {
        success: false,
        code: "cancel_failed",
        error: "Failed to cancel invitation",
      },
      { status: 500 },
    );
  }
}
