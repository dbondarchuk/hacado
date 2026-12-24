import { getAvoTaskNotificationText } from "@hacado/i18n/standalone";
import { getLoggerFactory } from "@hacado/logger";
import { getRedisClient } from "@hacado/services/bullmq";
import type { IServicesContainer } from "@hacado/types/services";
import { createHash, randomUUID } from "node:crypto";
import { getAvoPresence } from "./presence";
import type { AvoTaskOwner } from "./tasks";

/** Send only generic text; the event id is the notification deduplication key. */
export async function notifyAvoTask(input: {
  owner: AvoTaskOwner;
  taskId: string;
  eventId: string;
  memberId: string;
  services: IServicesContainer;
}) {
  const presence = await getAvoPresence(input.owner);
  if (presence.visibleAvoOpen) return true;

  const member = await input.services.teamService.getMemberById(input.memberId);
  if (
    !member ||
    member.status !== "active" ||
    member.userId !== input.owner.userId ||
    member.organizationId !== input.owner.organizationId
  ) {
    return true;
  }

  const redis = getRedisClient();
  const key = `avo:task-notification:${input.owner.organizationId}:${input.eventId}`;
  const token = randomUUID();
  const claimed = await redis.set(key, token, "EX", 120, "NX");

  if (!claimed) return (await redis.get(key)) === "done";

  const audience = { memberIds: [input.memberId] };
  const href = `/dashboard?avoTask=${encodeURIComponent(input.taskId)}`;
  const title = { key: "admin.avo.taskReady" as const };
  const message = { key: "admin.avo.taskReadyDescription" as const };
  const logger = getLoggerFactory(
    "AvoTaskNotification",
    input.owner.organizationId,
  )("notify");

  try {
    if (
      (!presence.avoOpen || presence.dashboardVisible) &&
      !(await redis.get(`${key}:dashboard`))
    ) {
      await input.services.dashboardNotificationsService.publishNotification({
        type: "avo-task-changed",
        audience,
        toast: {
          type: "info",
          title,
          message,
          action: { label: { key: "admin.avo.open" }, href },
        },
      });

      await redis.set(`${key}:dashboard`, "done", "EX", 30 * 86400);
    }

    const subscriptions = presence.dashboardVisible
      ? []
      : (
          await input.services.pushNotificationsService.listSubscriptionsByOrganization()
        ).filter(
          (subscription) =>
            subscription.memberId === input.memberId &&
            subscription.userId === input.owner.userId,
        );

    const text = await getAvoTaskNotificationText(member.language ?? "en");

    await Promise.all(
      subscriptions.map((subscription) =>
        input.services.notificationService.sendPush({
          endpoint: subscription.endpoint,
          keys: subscription.keys,
          expirationTime: subscription.expirationTime ?? null,
          memberId: subscription.memberId,
          payload: { ...text, url: href, tag: `avo-task-${input.eventId}` },
          idempotencyKey: `avo-${input.eventId}-${createHash("sha256").update(subscription.endpoint).digest("hex")}`,
        }),
      ),
    );

    await redis.eval(
      "if redis.call('get', KEYS[1]) == ARGV[1] then return redis.call('set', KEYS[1], 'done', 'EX', ARGV[2]) end return nil",
      1,
      key,
      token,
      30 * 86400,
    );

    return true;
  } catch (error) {
    logger.error(
      { err: error, taskId: input.taskId, eventId: input.eventId },
      "Avo task notification failed",
    );

    await redis.eval(
      "if redis.call('get', KEYS[1]) == ARGV[1] then return redis.call('del', KEYS[1]) end return 0",
      1,
      key,
      token,
    );

    return false;
  }
}
