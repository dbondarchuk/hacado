import { getOrganizationIdAndSlug, getSession } from "@/app/utils";
import { updateAvoPresence } from "@hacado/avo-runtime/presence";
import { getLoggerFactory } from "@hacado/logger";
import { unstable_rethrow } from "next/navigation";
import { NextRequest, NextResponse } from "next/server";

/**
 * @openapi
 * tags:
 *   - Avo
 * summary: Update Avo presence for a browser tab
 * requestBody:
 *   required: true
 *   content:
 *     application/json:
 *       schema:
 *         type: object
 *         required: [tabId, visible]
 *         properties:
 *           tabId:
 *             type: string
 *             minLength: 1
 *             maxLength: 100
 *             pattern: '^[a-zA-Z0-9-]{1,100}$'
 *           visible:
 *             type: boolean
 *           avoOpen:
 *             type: boolean
 *             default: false
 * responses:
 *   "200":
 *     description: Presence updated.
 *     content:
 *       application/json:
 *         schema:
 *           type: object
 *           properties:
 *             ok:
 *               type: boolean
 *               enum: [true]
 *   "400":
 *     description: Invalid presence data.
 *   "401":
 *     description: Authentication required or organization mismatch.
 *   "500":
 *     description: Failed to update presence.
 */
export async function POST(request: NextRequest) {
  const logger = getLoggerFactory("AdminAPI/avo/presence")("POST");
  try {
    const user = (await getSession())?.user;
    if (!user?.id || !user.organizationId) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { organizationId } = await getOrganizationIdAndSlug();
    if (organizationId !== user.organizationId) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await request.json();
    if (
      typeof body?.tabId !== "string" ||
      !/^[a-zA-Z0-9-]{1,100}$/.test(body.tabId) ||
      typeof body.visible !== "boolean" ||
      (body.avoOpen !== undefined && typeof body.avoOpen !== "boolean")
    ) {
      return NextResponse.json({ error: "Invalid presence" }, { status: 400 });
    }

    await updateAvoPresence(
      { organizationId, userId: user.id },
      body.tabId,
      body.visible,
      body.avoOpen ?? false,
    );

    return NextResponse.json({ ok: true });
  } catch (error) {
    unstable_rethrow(error);
    logger.error({ err: error }, "Failed to update Avo presence");
    return NextResponse.json({ error: "Request failed" }, { status: 500 });
  }
}
