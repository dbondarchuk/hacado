import { Queue } from "bullmq";

export const QUEUE_NAME = "prospect-demo-generation";

export function prospectsRedisConnection() {
  const url = new URL(
    process.env.PROSPECTS_REDIS_URL || "redis://localhost:6380",
  );

  if (!["redis:", "rediss:"].includes(url.protocol)) {
    throw new Error("Invalid PROSPECTS_REDIS_URL");
  }

  return {
    host: url.hostname,
    port: Number(url.port || 6379),
    username: url.username || undefined,
    password: url.password ? decodeURIComponent(url.password) : undefined,
    db: url.pathname.length > 1 ? Number(url.pathname.slice(1)) : 0,
    ...(url.protocol === "rediss:" ? { tls: {} } : {}),
  };
}

let queue: Queue | undefined;

export function prospectsGenerationQueue() {
  if (!queue) {
    queue = new Queue(QUEUE_NAME, {
      connection: {
        ...prospectsRedisConnection(),
        maxRetriesPerRequest: 1,
        enableOfflineQueue: false,
      },
    });

    queue.on("error", (error) =>
      console.error("Demo generation queue error", error.message),
    );
  }

  return queue;
}
