import {
  avoChatQueueName,
  enqueueAvoChat,
  type AvoChatJob,
} from "@hacado/avo-runtime/chat-queue";
import { runAvoChatTask } from "@hacado/avo-runtime/chat-task";
import { notifyAvoTask } from "@hacado/avo-runtime/task-notifications";
import {
  clearAvoTaskNotification,
  getAvoTask,
  listAvoTasksWithNotifications,
  listExpiredAvoTasks,
  listUnclaimedAvoTasks,
  transitionAvoTask,
} from "@hacado/avo-runtime/tasks";
import { getLoggerFactory } from "@hacado/logger";
import { ServicesContainer } from "@hacado/services/container";
import { Worker } from "bullmq";
import type Redis from "ioredis";
import { randomUUID } from "node:crypto";

export function createChatWorker(connection: Redis, signal: AbortSignal) {
  const concurrency = Number(process.env.AVO_CHAT_WORKER_CONCURRENCY || 2);
  if (!Number.isInteger(concurrency) || concurrency < 1 || concurrency > 8) {
    throw new Error("Invalid Avo chat worker concurrency");
  }

  const worker = new Worker<AvoChatJob>(
    avoChatQueueName,
    async (job) => {
      const { owner, taskId, revision } = job.data;
      if (
        !owner ||
        !/^[a-f\d]{24}$/i.test(owner.organizationId) ||
        typeof owner.userId !== "string" ||
        !owner.userId ||
        !/^[a-zA-Z0-9-]{1,100}$/.test(taskId) ||
        !Number.isSafeInteger(revision) ||
        revision < 0
      ) {
        throw new Error("Invalid Avo chat job");
      }

      await runAvoChatTask({ owner, taskId, revision, signal });
    },
    { connection, concurrency, autorun: false, maxStalledCount: 0 },
  );

  worker.on("failed", (job, error) => {
    getLoggerFactory("AvoChatWorker")("failed").error(
      { err: error, jobId: job?.id },
      "Avo chat job failed",
    );

    if (!job?.data?.owner || typeof job.data.taskId !== "string") return;

    void (async () => {
      const current = await getAvoTask(job.data.owner, job.data.taskId);
      const memberId = (
        current?.continuation as { user?: { memberId?: string } } | undefined
      )?.user?.memberId;

      await transitionAvoTask({
        owner: job.data.owner,
        id: job.data.taskId,
        revision: job.data.revision,
        from: "running",
        to: "failed",
        notificationMemberId: memberId,
        event: {
          id: randomUUID(),
          type: "error",
          data: { message: "Avo request failed" },
          createdAt: new Date(),
        },
      });
    })().catch((err) =>
      getLoggerFactory("AvoChatWorker")("failed").error(
        { err },
        "Could not mark Avo task failed",
      ),
    );
  });

  worker.on("error", (error) =>
    getLoggerFactory("AvoChatWorker")("error").error(
      { err: error },
      "Avo chat worker error",
    ),
  );

  const reconcile = async () => {
    for (const task of await listAvoTasksWithNotifications()) {
      const owner = {
        organizationId: task.organizationId,
        userId: task.userId,
      };

      for (const notification of task.pendingNotifications ?? []) {
        if (
          await notifyAvoTask({
            owner,
            taskId: task._id,
            eventId: notification.eventId,
            memberId: notification.memberId,
            services: ServicesContainer(task.organizationId, true),
          })
        ) {
          await clearAvoTaskNotification(owner, task._id, notification.eventId);
        }
      }
    }

    for (const task of await listExpiredAvoTasks(
      new Date(Date.now() - 16 * 60_000),
    )) {
      await transitionAvoTask({
        owner: { organizationId: task.organizationId, userId: task.userId },
        id: task._id,
        revision: task.revision,
        from: "running",
        to: "failed",
        notificationMemberId: (
          task.continuation as { user?: { memberId?: string } } | undefined
        )?.user?.memberId,
        event: {
          id: randomUUID(),
          type: "error",
          data: { message: "Avo task was interrupted" },
          createdAt: new Date(),
        },
      });
    }

    for (const task of await listUnclaimedAvoTasks()) {
      await enqueueAvoChat({
        owner: { organizationId: task.organizationId, userId: task.userId },
        taskId: task._id,
        revision: task.revision,
      });
    }
  };

  const timer = setInterval(() => {
    void reconcile().catch((err) =>
      getLoggerFactory("AvoChatWorker")("reconcile").error(
        { err },
        "Could not reconcile Avo tasks",
      ),
    );
  }, 10_000);

  timer.unref();
  worker.on("closed", () => clearInterval(timer));
  void reconcile().catch((err) =>
    getLoggerFactory("AvoChatWorker")("reconcile").error(
      { err },
      "Could not reconcile Avo tasks",
    ),
  );

  return worker;
}
