import { getRedisClient } from "@hacado/services/bullmq";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { test } from "node:test";
import { avoTaskChannel, publishAvoTaskUpdate } from "./task-events";

test(
  "task updates are delivered only to the owning user's channel",
  { skip: !process.env.AVO_TASK_INTEGRATION },
  async () => {
    const owner = { organizationId: randomUUID(), userId: randomUUID() };
    const redis = getRedisClient();
    const subscriber = redis.duplicate();
    const ownerChannel = avoTaskChannel(owner);
    const otherChannel = avoTaskChannel({ ...owner, userId: randomUUID() });
    try {
      await subscriber.subscribe(ownerChannel, otherChannel);
      const received = new Promise<{ channel: string; message: string }>(
        (resolve) => {
          subscriber.once("message", (channel, message) =>
            resolve({ channel, message }),
          );
        },
      );

      await publishAvoTaskUpdate(owner, {
        taskId: "task-1",
        status: "completed",
        revision: 1,
      });

      const message = await received;
      assert.equal(message.channel, ownerChannel);
      assert.deepEqual(JSON.parse(message.message), {
        taskId: "task-1",
        status: "completed",
        revision: 1,
      });
    } finally {
      subscriber.disconnect();
      await redis.quit();
    }
  },
);
