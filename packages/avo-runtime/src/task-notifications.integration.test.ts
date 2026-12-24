import { getRedisClient } from "@hacado/services/bullmq";
import type { IServicesContainer } from "@hacado/types/services";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { test } from "node:test";
import { updateAvoPresence } from "./presence";
import { notifyAvoTask } from "./task-notifications";

test(
  "closed Avo shows a dashboard notification, while push is reserved for away users",
  { skip: !process.env.AVO_TASK_INTEGRATION },
  async () => {
    const owner = { organizationId: randomUUID(), userId: randomUUID() };
    const memberId = randomUUID();
    const taskId = randomUUID();
    const eventId = randomUUID();
    const closedEventId = randomUUID();
    const hiddenEventId = randomUUID();
    const otherVisibleEventId = randomUUID();
    const redis = getRedisClient();
    const notifications: any[] = [];
    const deliveries: any[] = [];
    let failOnce = true;
    const services = {
      teamService: {
        getMemberById: async () => ({
          _id: memberId,
          userId: owner.userId,
          organizationId: owner.organizationId,
          status: "active",
        }),
      },
      dashboardNotificationsService: {
        publishNotification: async (value: unknown) => {
          notifications.push(value);
        },
      },
      pushNotificationsService: {
        listSubscriptionsByOrganization: async () => [
          {
            endpoint: "https://push.invalid/test",
            memberId,
            userId: owner.userId,
            keys: { p256dh: "a", auth: "b" },
          },
          {
            endpoint: "https://push.invalid/other",
            memberId,
            userId: randomUUID(),
            keys: { p256dh: "a", auth: "b" },
          },
        ],
      },
      notificationService: {
        sendPush: async (value: unknown) => {
          if (failOnce) {
            failOnce = false;
            throw new Error("temporary failure");
          }

          deliveries.push(value);
        },
      },
    } as unknown as IServicesContainer;

    try {
      const input = { owner, taskId, eventId, memberId, services };
      await updateAvoPresence(owner, "visible-tab", true, true);
      assert.equal(await notifyAvoTask(input), true);
      assert.equal(notifications.length, 0);
      await updateAvoPresence(owner, "second-tab", true, false);
      assert.equal(
        await notifyAvoTask({ ...input, eventId: closedEventId }),
        true,
      );

      assert.equal(notifications.length, 0);
      await updateAvoPresence(owner, "visible-tab", true, false);
      assert.equal(
        await notifyAvoTask({ ...input, eventId: closedEventId }),
        true,
      );

      assert.equal(
        await notifyAvoTask({ ...input, eventId: closedEventId }),
        true,
      );

      assert.equal(notifications.length, 1);
      assert.equal(deliveries.length, 0);
      await updateAvoPresence(owner, "visible-tab", false);
      await updateAvoPresence(owner, "second-tab", false);
      assert.equal(await notifyAvoTask(input), false);
      assert.equal(notifications.length, 2);
      assert.equal(await notifyAvoTask(input), true);
      assert.equal(await notifyAvoTask(input), true);
      assert.equal(notifications.length, 2);
      assert.equal(deliveries.length, 1);
      assert.deepEqual(notifications[0].audience.memberIds, [memberId]);
      assert.equal(
        notifications[0].toast.action.href,
        `/dashboard?avoTask=${taskId}`,
      );

      assert.equal(
        deliveries[0].payload.body,
        "Open Avo to continue your task.",
      );

      assert.ok(deliveries[0].idempotencyKey.includes(eventId));
      await updateAvoPresence(owner, "visible-tab", false, true);
      assert.equal(
        await notifyAvoTask({ ...input, eventId: hiddenEventId }),
        true,
      );

      assert.equal(notifications.length, 2);
      assert.equal(deliveries.length, 2);
      assert.equal(
        await notifyAvoTask({ ...input, eventId: hiddenEventId }),
        true,
      );

      assert.equal(deliveries.length, 2);
      await updateAvoPresence(owner, "second-tab", true, false);
      assert.equal(
        await notifyAvoTask({ ...input, eventId: otherVisibleEventId }),
        true,
      );

      assert.equal(notifications.length, 3);
      assert.equal(deliveries.length, 2);
    } finally {
      await redis.del(
        `avo:presence:${owner.organizationId}:${owner.userId}`,
        `avo:presence:${owner.organizationId}:${owner.userId}:open`,
        `avo:presence:${owner.organizationId}:${owner.userId}:visible-open`,
        `avo:task-notification:${owner.organizationId}:${eventId}`,
        `avo:task-notification:${owner.organizationId}:${eventId}:dashboard`,
        `avo:task-notification:${owner.organizationId}:${closedEventId}`,
        `avo:task-notification:${owner.organizationId}:${closedEventId}:dashboard`,
        `avo:task-notification:${owner.organizationId}:${hiddenEventId}`,
        `avo:task-notification:${owner.organizationId}:${hiddenEventId}:dashboard`,
        `avo:task-notification:${owner.organizationId}:${otherVisibleEventId}`,
        `avo:task-notification:${owner.organizationId}:${otherVisibleEventId}:dashboard`,
      );

      await redis.quit();
    }
  },
);
