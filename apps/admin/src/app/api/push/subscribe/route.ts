import {
  getOrganizationId,
  getServicesContainer,
  getSession,
} from "@/app/utils";
import { getLoggerFactory } from "@hacado/logger";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";

export const dynamic = "force-dynamic";

const subscriptionSchema = z.object({
  endpoint: z.string().url(),
  expirationTime: z.number().nullable().optional(),
  keys: z.object({
    p256dh: z.string().min(1),
    auth: z.string().min(1),
  }),
});

/**
 * @openapi
 * tags:
 *   - Push
 * summary: Save a push subscription
 * requestBody:
 *   required: true
 *   content:
 *     application/json:
 *       schema:
 *         type: object
 *         required:
 *           - endpoint
 *           - keys
 *         properties:
 *           endpoint:
 *             type: string
 *             format: uri
 *           expirationTime:
 *             type:
 *               - number
 *               - "null"
 *           keys:
 *             type: object
 *             required:
 *               - p256dh
 *               - auth
 *             properties:
 *               p256dh:
 *                 type: string
 *                 minLength: 1
 *               auth:
 *                 type: string
 *                 minLength: 1
 * responses:
 *   "200":
 *     description: Subscription saved or deleted.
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
 *     description: Invalid subscription.
 *   "401":
 *     description: Authentication or member is missing.
 */
export async function POST(request: NextRequest) {
  const logger = getLoggerFactory("AdminAPI/push/subscribe")("POST");
  logger.debug("Saving push subscription");

  const session = await getSession();
  if (!session) {
    logger.debug("Unauthorized push subscribe request");
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const parsed = subscriptionSchema.safeParse(await request.json());
  if (!parsed.success) {
    logger.warn({ error: parsed.error }, "Invalid push subscription");
    return NextResponse.json(
      { error: "Invalid subscription", details: parsed.error.flatten() },
      { status: 400 },
    );
  }

  const organizationId = await getOrganizationId();
  const memberId = session.user.memberId;

  if (!organizationId || !memberId) {
    logger.debug(
      {
        hasOrganizationId: Boolean(organizationId),
        hasMemberId: Boolean(memberId),
      },
      "Missing organization or member for push subscribe",
    );

    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  logger.debug(
    {
      organizationId,
      memberId,
      userId: session.user.id,
      endpoint: parsed.data.endpoint,
    },
    "Upserting push subscription",
  );

  const services = await getServicesContainer();
  const record = await services.pushNotificationsService.upsertSubscription({
    organizationId,
    memberId,
    userId: session.user.id,
    endpoint: parsed.data.endpoint,
    keys: parsed.data.keys,
    expirationTime: parsed.data.expirationTime ?? null,
    userAgent: request.headers.get("user-agent") ?? undefined,
  });

  logger.info(
    { memberId, endpoint: record.endpoint },
    "Push subscription saved",
  );

  return NextResponse.json({ ok: true });
}

/**
 * @openapi
 * tags:
 *   - Push
 * summary: Remove a push subscription
 * description: Supply the endpoint in the JSON body or query string. If both are supplied, the body takes precedence.
 * parameters:
 *   - name: endpoint
 *     in: query
 *     schema:
 *       type: string
 * requestBody:
 *   content:
 *     application/json:
 *       schema:
 *         type: object
 *         properties:
 *           endpoint:
 *             type: string
 * responses:
 *   "200":
 *     description: Subscription saved or deleted.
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
 *     description: Missing endpoint.
 *   "401":
 *     description: Authentication required.
 *   "403":
 *     description: The endpoint belongs to another member.
 */
export async function DELETE(request: NextRequest) {
  const logger = getLoggerFactory("AdminAPI/push/subscribe")("DELETE");
  logger.debug("Deleting push subscription");

  const session = await getSession();
  if (!session) {
    logger.debug("Unauthorized push unsubscribe request");
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = await request.json().catch(() => null);
  const endpoint =
    typeof body?.endpoint === "string"
      ? body.endpoint
      : request.nextUrl.searchParams.get("endpoint");

  if (!endpoint) {
    logger.debug("Push unsubscribe missing endpoint");
    return NextResponse.json({ error: "endpoint required" }, { status: 400 });
  }

  const services = await getServicesContainer();
  const existing =
    await services.pushNotificationsService.getSubscriptionByEndpoint(endpoint);

  logger.debug(
    {
      endpoint,
      found: Boolean(existing),
      existingMemberId: existing?.memberId,
      sessionMemberId: session.user.memberId,
    },
    "Loaded push subscription for delete",
  );

  if (existing && existing.memberId !== session.user.memberId) {
    logger.warn(
      { endpoint, memberId: session.user.memberId },
      "Push subscription ownership mismatch",
    );

    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  await services.pushNotificationsService.deleteSubscriptionByEndpoint(
    endpoint,
  );

  logger.info({ endpoint }, "Push subscription deleted");
  return NextResponse.json({ ok: true });
}
