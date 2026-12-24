import { getRedisClient } from "@hacado/services/bullmq";
import { Queue } from "bullmq";
import type { AvoTaskOwner } from "./tasks";

export const avoChatQueueName = process.env.AVO_CHAT_QUEUE_NAME || "avo-chat";
export type AvoChatJob = {
  owner: AvoTaskOwner;
  taskId: string;
  revision: number;
};

let queue: Queue<AvoChatJob> | undefined;

export async function enqueueAvoChat(job: AvoChatJob) {
  queue ??= new Queue<AvoChatJob>(avoChatQueueName, {
    connection: getRedisClient(),
  });

  await queue.add("chat", job, {
    jobId: `${job.taskId}-${job.revision}`,
    attempts: 1,
    removeOnComplete: { age: 7 * 86400, count: 10000 },
    removeOnFail: { age: 7 * 86400, count: 10000 },
  });
}

export async function closeAvoChatQueue() {
  const current = queue;
  queue = undefined;
  await current?.close();
}
