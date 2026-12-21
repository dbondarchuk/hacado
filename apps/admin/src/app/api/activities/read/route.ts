import { getServicesContainer } from "@/app/utils";
import { requirePermission } from "@/lib/auth/require-permission";
import { getLoggerFactory } from "@hacado/logger";
import { okStatus } from "@hacado/types/general";
import { NextResponse } from "next/server";

/**
 * @openapi
 * tags:
 *   - Activity
 * summary: Mark the activity feed as read
 * description: Marks the activity feed read for the current member. Requires the activity read permission.
 * responses:
 *   "200":
 *     description: Activity feed marked read.
 *     content:
 *       application/json:
 *         schema:
 *           type: string
 *           const: ok
 *   "401":
 *     description: Authentication required.
 *   "403":
 *     description: The member lacks activity read permission.
 */
export async function POST() {
  const logger = getLoggerFactory("AdminAPI/activities/read")("POST");
  const auth = await requirePermission("activity", "read", logger);
  if (!auth.ok) return auth.response;

  const servicesContainer = await getServicesContainer();
  await servicesContainer.activityService.markActivityFeedRead(
    auth.user.memberId,
  );

  auth.logger.debug("Activity feed marked read");
  return NextResponse.json(okStatus, { status: 200 });
}
