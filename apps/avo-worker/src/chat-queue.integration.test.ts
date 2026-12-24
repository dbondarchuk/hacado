import { requestAvoTaskCancellation } from "@hacado/avo-runtime/task-cancellation";
import { createAvoTask, getAvoTask } from "@hacado/avo-runtime/tasks";
import { getRedisClient } from "@hacado/services/bullmq";
import { getDbClient, getDbConnection } from "@hacado/services/database";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { randomUUID } from "node:crypto";
import { test } from "node:test";

test(
  "dedicated worker consumes a durable chat job and records failure",
  { skip: !process.env.AVO_TASK_INTEGRATION, timeout: 45_000 },
  async () => {
    const taskId = randomUUID();
    const cancelledId = randomUUID();
    const owner = {
      organizationId: "123456789012345678901234",
      userId: randomUUID(),
    };

    const queueName = `avo-chat-test-${randomUUID()}`;
    process.env.AVO_CHAT_QUEUE_NAME = queueName;
    const { enqueueAvoChat, closeAvoChatQueue } = await import(
      "@hacado/avo-runtime/chat-queue"
    );

    const port = 16000 + Math.floor(Math.random() * 1000);
    const child = spawn(process.execPath, ["apps/avo-worker/dist/index.js"], {
      env: {
        ...process.env,
        AVO_CHAT_QUEUE_NAME: queueName,
        AVO_WORKER_QUEUE_NAME: `avo-worker-test-${taskId}`,
        AVO_WORKER_PORT: String(port),
        AVO_PROXY_PORT: String(port + 1000),
      },
      stdio: "ignore",
      windowsHide: true,
    });

    try {
      let ready = false;
      for (let attempt = 0; attempt < 100; attempt += 1) {
        if (child.exitCode !== null) {
          throw new Error("Worker exited before becoming ready");
        }

        const response = await fetch(`http://127.0.0.1:${port}/health`).catch(
          () => null,
        );

        if (response?.ok) {
          ready = true;
          break;
        }

        await new Promise((resolve) => setTimeout(resolve, 100));
      }

      assert.equal(ready, true);
      const now = new Date();
      await createAvoTask({
        _id: taskId,
        ...owner,
        conversationId: randomUUID(),
        status: "running",
        revision: 0,
        events: [],
        continuation: {},
        createdAt: now,
        updatedAt: now,
      });

      await enqueueAvoChat({ owner, taskId, revision: 0 });
      await enqueueAvoChat({ owner, taskId, revision: 0 });
      let status = "running";
      for (
        let attempt = 0;
        attempt < 100 && status === "running";
        attempt += 1
      ) {
        await new Promise((resolve) => setTimeout(resolve, 100));
        status = (await getAvoTask(owner, taskId))?.status ?? "missing";
      }

      assert.equal(status, "failed");
      assert.equal(
        (await getAvoTask(owner, taskId))?.events.filter(
          (event) => event.type === "error",
        ).length,
        1,
      );

      await requestAvoTaskCancellation(owner, cancelledId);
      await createAvoTask({
        _id: cancelledId,
        ...owner,
        conversationId: randomUUID(),
        status: "running",
        revision: 0,
        events: [],
        continuation: {},
        createdAt: now,
        updatedAt: now,
      });

      await enqueueAvoChat({ owner, taskId: cancelledId, revision: 0 });
      let cancelledStatus = "running";
      for (
        let attempt = 0;
        attempt < 100 && cancelledStatus === "running";
        attempt += 1
      ) {
        await new Promise((resolve) => setTimeout(resolve, 100));
        cancelledStatus =
          (await getAvoTask(owner, cancelledId))?.status ?? "missing";
      }

      assert.equal(cancelledStatus, "cancelled");
    } finally {
      child.kill();
      if (child.exitCode === null) {
        await new Promise<void>((resolve) =>
          child.once("exit", () => resolve()),
        );
      }

      await closeAvoChatQueue();
      const { Queue } = await import("bullmq");
      const queue = new Queue(queueName, { connection: getRedisClient() });
      await queue.obliterate({ force: true });
      await queue.close();
      const inspectionQueue = new Queue(`avo-worker-test-${taskId}`, {
        connection: getRedisClient(),
      });

      await inspectionQueue.obliterate({ force: true });
      await inspectionQueue.close();
      await getRedisClient().del(
        `avo:task-cancel:${owner.organizationId}:${owner.userId}:${cancelledId}`,
      );

      await getRedisClient().quit();
      await (await getDbConnection())
        .collection("avo_tasks")
        .deleteMany({ _id: { $in: [taskId, cancelledId] } } as never);

      await (await getDbClient()).close();
    }
  },
);
