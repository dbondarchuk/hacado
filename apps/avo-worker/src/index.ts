import { closeAvoChatQueue } from "@hacado/avo-runtime/chat-queue";
import { getLoggerFactory } from "@hacado/logger";
import { runWithLogContext } from "@hacado/logger/context";
import { getRedisClient } from "@hacado/services/bullmq";
import { Worker } from "bullmq";
import dotenv from "dotenv";
import Redis from "ioredis";
import { createServer } from "node:http";
import { resolve } from "node:path";
import { createChatWorker } from "./chat-worker";
import {
  captureOwnPage,
  inspectSite,
  validateInspectPayload,
  validateOwnPagePayload,
} from "./inspect";
import { JobRegistry } from "./jobs";
import { prepareInsightMaterials } from "./prepare-insight";
import { createAvoProxy } from "./proxy";

dotenv.config();
dotenv.config({ path: resolve(process.cwd(), "../../.env") });

const registry = new JobRegistry();
registry.register("prepareInsightMaterials", prepareInsightMaterials);
registry.register("inspectSite", {
  validate: validateInspectPayload,
  execute: inspectSite,
});

registry.register("captureOwnPage", {
  validate: validateOwnPagePayload,
  execute: captureOwnPage,
});

const port = Number(process.env.AVO_WORKER_PORT || 5558);
const proxyPort = Number(process.env.AVO_PROXY_PORT || 5559);
const proxy = createAvoProxy();
const concurrency = Number(process.env.AVO_WORKER_CONCURRENCY || 2);
if (
  !Number.isInteger(proxyPort) ||
  proxyPort < 1 ||
  proxyPort > 65535 ||
  proxyPort === port ||
  !Number.isInteger(port) ||
  port < 1 ||
  port > 65535 ||
  !Number.isInteger(concurrency) ||
  concurrency < 1 ||
  concurrency > 8
) {
  throw new Error("Invalid Avo worker port or concurrency");
}

// Inspection refuses to launch Chromium until a controlled proxy is configured.
const connection = new Redis({
  host: process.env.REDIS_HOST || "localhost",
  port: Number(process.env.REDIS_PORT || 6379),
  username: process.env.REDIS_USERNAME || undefined,
  password: process.env.REDIS_PASSWORD || undefined,
  db: Number(process.env.REDIS_DB || 0),
  maxRetriesPerRequest: null,
});

const controller = new AbortController();
const chatWorker = createChatWorker(connection, controller.signal);
const worker = new Worker(
  process.env.AVO_WORKER_QUEUE_NAME || "avo-worker",
  async (bullJob) => {
    const originId =
      typeof bullJob.data.requestId === "string" &&
      /^[a-zA-Z0-9-]{1,100}$/.test(bullJob.data.requestId)
        ? bullJob.data.requestId
        : String(bullJob.id);

    return runWithLogContext(
      { requestId: originId, jobId: bullJob.id },
      async () => {
        const { job, payload, organizationId, requestId } = registry.get(
          bullJob.data,
        );

        const logger = getLoggerFactory("AvoWorker", organizationId, {
          requestId,
          jobId: bullJob.id,
        })("executeJob");

        logger.debug(
          { event: "function.enter", type: bullJob.name },
          "Avo job started",
        );

        try {
          const result = await job.execute(
            {
              signal: controller.signal,
              finalAttempt:
                bullJob.attemptsMade + 1 >= (bullJob.opts.attempts ?? 1),
              organizationId,
              requestId: requestId ?? originId,
              redis: connection,
              cancelled: async () =>
                (await connection.exists(`avo:cancel:${bullJob.id}`)) > 0,
              progress: async (stage, labelKey) => {
                logger.debug(
                  { event: "function.progress", stage, labelKey },
                  "Avo job progressed",
                );

                await bullJob.updateProgress({ stage, labelKey });
              },
              screenshotProgress: async (screenshot) => {
                await bullJob.updateProgress({
                  stage: "capturing",
                  labelKey: "avo.siteLook.screenshotReady",
                  screenshot,
                });
              },
            },
            payload,
          );

          logger.debug({ event: "function.return" }, "Avo job returned");
          return result;
        } catch (err) {
          logger.error({ event: "function.error", err }, "Avo job failed");

          throw err;
        }
      },
    );
  },
  { connection, concurrency, autorun: false },
);

worker.on("completed", (job) =>
  getLoggerFactory("AvoWorker", job.data.organizationId, {
    requestId: job.data.requestId,
    jobId: job.id,
  })("completed").debug({ jobId: job.id }, "Avo job completed"),
);

worker.on("failed", (job, error) =>
  getLoggerFactory("AvoWorker", job?.data.organizationId, {
    requestId: job?.data.requestId,
    jobId: job?.id,
  })("failed").error({ jobId: job?.id, error }, "Avo job failed"),
);

worker.on("error", (error) =>
  getLoggerFactory("AvoWorker")("workerError").error(
    { err: error },
    "Avo worker error",
  ),
);

const health = createServer((request, response) => {
  if (request.url !== "/health") {
    response.writeHead(404).end();
    return;
  }

  response.writeHead(
    worker.isRunning() && chatWorker.isRunning() && proxy.server.listening
      ? 200
      : 503,
    {
      "content-type": "application/json",
    },
  );

  response.end(
    JSON.stringify({
      status:
        worker.isRunning() && chatWorker.isRunning() && proxy.server.listening
          ? "ok"
          : "unavailable",
    }),
  );
});

health.listen(port, "0.0.0.0", () =>
  getLoggerFactory("AvoWorker")("health").info(
    { port, concurrency },
    "Avo worker started",
  ),
);

proxy.server.once("error", (error) => {
  getLoggerFactory("AvoWorker")("proxy").error(
    { err: error },
    "Avo proxy failed",
  );

  exitAfterShutdown(1);
});

proxy.server.listen(proxyPort, "127.0.0.1", () => {
  getLoggerFactory("AvoWorker")("proxy").debug(
    { proxyPort },
    "Local browser proxy ready",
  );

  void worker.run().catch((error) => {
    getLoggerFactory("AvoWorker")("run").error(
      { err: error },
      "Avo worker stopped unexpectedly",
    );

    exitAfterShutdown(1);
  });

  void chatWorker.run().catch((error) => {
    getLoggerFactory("AvoChatWorker")("run").error(
      { err: error },
      "Avo chat worker stopped unexpectedly",
    );

    exitAfterShutdown(1);
  });
});

async function shutdown() {
  const logger = getLoggerFactory("AvoWorker")("shutdown");
  logger.info("Stopping Avo worker");
  controller.abort();
  health.close();
  await worker.close();
  await chatWorker.close();
  await closeAvoChatQueue();
  await getRedisClient().quit();
  proxy.close();
  await connection.quit();
}

process.once("SIGTERM", () => {
  exitAfterShutdown(0);
});

process.once("SIGINT", () => {
  exitAfterShutdown(0);
});

let stopping = false;

function exitAfterShutdown(code: number) {
  if (stopping) return;

  stopping = true;
  void shutdown()
    .then(() => process.exit(code))
    .catch((error) => {
      getLoggerFactory("AvoWorker")("shutdown").error(
        { err: error },
        "Avo worker shutdown failed",
      );

      process.exit(1);
    });
}
