import { getServicesContainer, getUser } from "@/app/utils";
import { requirePermission } from "@/lib/auth/require-permission";
import { getLoggerFactory } from "@hacado/logger";
import { gateMemberIds } from "@hacado/utils/gate-member-ids";
import { canFilterCommunicationByMember } from "@hacado/utils/permissions";
import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";

/**
 * @openapi
 * tags:
 *   - Communication Logs
 * summary: Get communication log content
 * description: The result is restricted according to the current user's member access.
 * responses:
 *   "200":
 *     description: Communication log content.
 *     content:
 *       application/json:
 *         schema:
 *           type: object
 *           required: [text]
 *           properties:
 *             text: { type: string }
 *             html: { type: string }
 *             data:
 *               description: Provider-specific payload.
 *   "404":
 *     description: Log not found or not visible.
 */
export async function GET(
  _request: Request,
  { params }: RouteContext<"/api/communication-logs/[id]">,
) {
  const logger = getLoggerFactory("AdminAPI/communication-logs/[id]")("GET");
  const permission = await requirePermission("communication", "read", logger);
  if (!permission.ok) return permission.response;

  const { id } = await params;
  const [servicesContainer, user] = await Promise.all([
    getServicesContainer(),
    getUser(),
  ]);

  const memberIds = gateMemberIds(user, undefined, {
    canFilter: canFilterCommunicationByMember,
  });

  if (!canFilterCommunicationByMember(user) && !user.memberId) {
    return NextResponse.json(
      { success: false, code: "forbidden", error: "Forbidden" },
      { status: 403 },
    );
  }

  logger.debug({ logId: id, memberIds }, "Fetching communication log payload");

  const content =
    await servicesContainer.communicationLogsService.getCommunicationLogContent(
      id,
      { memberId: memberIds ?? undefined },
    );

  if (!content) {
    logger.warn({ logId: id }, "Communication log payload not found");
    return NextResponse.json(
      { success: false, error: "communication_log_not_found" },
      { status: 404 },
    );
  }

  return NextResponse.json(content);
}
