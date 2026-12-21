import { getActor, getServicesContainer } from "@/app/utils";
import { requirePermission } from "@/lib/auth/require-permission";
import { userUpdateSchema } from "@hacado/api-sdk/admin/schemas/user";
import { getLoggerFactory } from "@hacado/logger";
import type { SessionUser } from "@hacado/types/users";
import { canUpdateTeamMemberProfile } from "@hacado/utils/permissions";
import { NextRequest, NextResponse } from "next/server";

export const dynamic = "force-dynamic";

type RouteContext = { params: Promise<{ id: string }> };

async function loadTargetAndAuthorize(memberId: string, user: SessionUser) {
  const services = await getServicesContainer();
  const member = await services.teamService.getMemberById(memberId);
  if (!member) {
    return {
      ok: false as const,
      response: NextResponse.json(
        { success: false, code: "not_found", error: "Member not found" },
        { status: 404 },
      ),
    };
  }

  if (user.memberId === member._id) {
    return { ok: true as const, member, services };
  }

  if (
    !canUpdateTeamMemberProfile(user, {
      memberId: member._id,
      role: member.role,
    })
  ) {
    return {
      ok: false as const,
      response: NextResponse.json(
        { success: false, code: "forbidden", error: "Forbidden" },
        { status: 403 },
      ),
    };
  }

  return { ok: true as const, member, services };
}

/**
 * @openapi
 * tags:
 *   - Teams
 * summary: Get a team member profile
 * description: Requires team update permission and access to the target member.
 * responses:
 *   "200":
 *     description: Member profile.
 *     content:
 *       application/json:
 *         schema:
 *           $ref: "#/components/schemas/MemberResponse"
 *   "401":
 *     description: Authentication required.
 *   "403":
 *     description: Insufficient team permissions.
 *   "404":
 *     description: Member not found.
 */
export async function GET(_request: NextRequest, { params }: RouteContext) {
  const logger = getLoggerFactory("AdminAPI/teams/members/[id]/profile")("GET");
  const auth = await requirePermission("team", "update", logger);
  if (!auth.ok) return auth.response;

  const { id } = await params;
  const gate = await loadTargetAndAuthorize(id, auth.user);
  if (!gate.ok) return gate.response;

  return NextResponse.json(gate.member);
}

/**
 * @openapi
 * tags:
 *   - Teams
 * summary: Update a team member profile
 * description: Requires team update permission and access to the target member. calendarSources and meetingUrlProviderAppId are ignored.
 * requestBody:
 *   required: true
 *   content:
 *     application/json:
 *       schema:
 *         $ref: "#/components/schemas/CurrentUserUpdate"
 * responses:
 *   "200":
 *     description: Updated member profile.
 *     content:
 *       application/json:
 *         schema:
 *           $ref: "#/components/schemas/MemberResponse"
 *   "400":
 *     description: Invalid profile.
 *   "401":
 *     description: Authentication required.
 *   "403":
 *     description: Insufficient team permissions.
 *   "404":
 *     description: Member not found.
 */
export async function PATCH(request: NextRequest, { params }: RouteContext) {
  const logger = getLoggerFactory("AdminAPI/teams/members/[id]/profile")(
    "PATCH",
  );

  const auth = await requirePermission("team", "update", logger);
  if (!auth.ok) return auth.response;

  const { id } = await params;
  const gate = await loadTargetAndAuthorize(id, auth.user);
  if (!gate.ok) return gate.response;

  const { data, error, success } = userUpdateSchema
    .partial()
    .safeParse(await request.json());

  if (!success) {
    auth.logger.warn({ error }, "Invalid member profile update format");
    return NextResponse.json(
      { error, success: false, code: "invalid_request_format" },
      { status: 400 },
    );
  }

  const {
    calendarSources: _calendarSources,
    meetingUrlProviderAppId: _meetingUrlProviderAppId,
    ...rest
  } = data;

  auth.logger.debug(
    { memberId: id, data: rest },
    "Updating other member profile fields",
  );

  const actor = await getActor();
  await gate.services.teamService.updateMemberProfile(id, rest, actor);

  const updated = await gate.services.teamService.getMemberById(id);
  if (!updated) {
    return NextResponse.json(
      { success: false, code: "not_found", error: "Member not found" },
      { status: 404 },
    );
  }

  return NextResponse.json(updated);
}
