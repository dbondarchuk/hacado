import { getLoggerFactory } from "@hacado/logger";
import type {
  AvoInspectSitePayload,
  AvoInspectionResult,
  AvoWorkerProgress,
  IAvoWorkerService,
} from "@hacado/types/services";
import { Job, Queue, QueueEvents } from "bullmq";
import type { Redis } from "ioredis";
import { createHash, randomUUID } from "node:crypto";

const queueName = process.env.AVO_WORKER_QUEUE_NAME || "avo-worker";
let queue: Queue | undefined;
let events: QueueEvents | undefined;

function clients(redis: Redis): { queue: Queue; events: QueueEvents } {
  queue ??= new Queue(queueName, { connection: redis });
  events ??= new QueueEvents(queueName, { connection: redis });
  return { queue, events };
}

function isInspectionResult(value: unknown): value is AvoInspectionResult {
  return (
    !!value &&
    typeof value === "object" &&
    Array.isArray((value as AvoInspectionResult).screenshots) &&
    typeof (value as AvoInspectionResult).finalUrl === "string"
  );
}

export class AvoWorkerService implements IAvoWorkerService {
  private readonly loggerFactory;
  constructor(
    private readonly organizationId: string,
    private readonly redis: Redis,
  ) {
    this.loggerFactory = getLoggerFactory("AvoWorkerService", organizationId);
  }

  async prepareInsightMaterials(preparationJobId: string): Promise<void> {
    const logger = this.loggerFactory("prepareInsightMaterials");
    logger.debug(
      { event: "function.enter", preparationJobId },
      "Queueing insight preparation",
    );

    const { queue } = clients(this.redis);
    try {
      await queue.add(
        "prepareInsightMaterials",
        {
          type: "prepareInsightMaterials",
          organizationId: this.organizationId,
          requestId: randomUUID(),
          payload: { preparationJobId },
        },
        {
          jobId: preparationJobId,
          attempts: 3,
          backoff: { type: "exponential", delay: 5000 },
          removeOnComplete: { age: 86400, count: 1000 },
          removeOnFail: { age: 86400, count: 1000 },
        },
      );

      logger.debug(
        { event: "function.return", preparationJobId },
        "Insight preparation queued",
      );
    } catch (error) {
      logger.error(
        { event: "function.error", err: error, preparationJobId },
        "Unable to queue insight preparation",
      );

      throw error;
    }
  }

  inspectSite(
    input: AvoInspectSitePayload,
    options: {
      requestId?: string;
      signal?: AbortSignal;
      onProgress?: (progress: AvoWorkerProgress) => void;
      forceRefresh?: boolean;
    } = {},
  ) {
    return this.runJob("inspectSite", input, options);
  }

  captureOwnPage(
    pageId: string,
    options: {
      requestId?: string;
      signal?: AbortSignal;
      onProgress?: (progress: AvoWorkerProgress) => void;
    } = {},
  ) {
    return this.runJob("captureOwnPage", { pageId }, options);
  }

  private async runJob(
    type: "inspectSite" | "captureOwnPage",
    input: AvoInspectSitePayload | { pageId: string },
    options: {
      requestId?: string;
      signal?: AbortSignal;
      onProgress?: (progress: AvoWorkerProgress) => void;
      forceRefresh?: boolean;
    } = {},
  ): Promise<AvoInspectionResult> {
    const requestId = options.requestId ?? randomUUID();
    const logger = getLoggerFactory("AvoWorkerService", this.organizationId, {
      requestId,
    })(type);

    options.signal?.throwIfAborted();
    logger.debug(
      { event: "function.enter", type },
      "Inspection request entered",
    );

    const key = createHash("sha256")
      .update(
        JSON.stringify({
          organizationId: this.organizationId,
          type,
          input,
          version: 5,
        }),
      )
      .digest("hex");

    const capturesMedia =
      type === "captureOwnPage" ||
      ("url" in input &&
        (input.capture?.desktop !== false || input.capture?.mobile !== false));

    const cacheKey = `avo:inspection-result:${key}`;
    if (!capturesMedia && !options.forceRefresh) {
      const cached = await this.redis.get(cacheKey);
      options.signal?.throwIfAborted();
      if (cached) {
        try {
          const result: unknown = JSON.parse(cached);
          if (isInspectionResult(result) && result.screenshots.length === 0) {
            logger.debug(
              { event: "function.progress", stage: "cache-hit" },
              "Using completed link inspection",
            );

            return result;
          }
        } catch (error) {
          logger.warn(
            { err: error },
            "Ignoring invalid cached inspection result",
          );
        }
      }
    }

    // Share completed read-only results; each in-flight request owns its cancellation flag.
    const jobId = `${key}-${randomUUID()}`;
    const { queue, events } = clients(this.redis);
    await events.waitUntilReady();
    options.signal?.throwIfAborted();

    const cacheResult = async (result: AvoInspectionResult) => {
      if (
        capturesMedia ||
        options.signal?.aborted ||
        result.screenshots.length
      ) {
        return;
      }

      try {
        await this.redis.set(cacheKey, JSON.stringify(result), "EX", 3600);
        logger.debug(
          { event: "function.progress", stage: "cached" },
          "Cached completed link inspection",
        );
      } catch (error) {
        logger.warn({ err: error }, "Failed to cache completed inspection");
      }
    };

    const job = await queue.add(
      type,
      {
        type,
        organizationId: this.organizationId,
        requestId,
        payload: input,
      },
      {
        jobId,
        attempts: 1,
        removeOnComplete: { age: 3600, count: 1000 },
        removeOnFail: { age: 3600, count: 1000 },
      },
    );

    logger.debug({ jobId: job.id, type }, "Avo inspection queued");
    const onProgress = ({
      jobId: changedId,
      data,
    }: {
      jobId: string;
      data: unknown;
    }) => {
      if (changedId === job.id && data && typeof data === "object") {
        if (!options.signal?.aborted) {
          logger.debug(
            {
              event: "function.progress",
              jobId: job.id,
              stage: (data as AvoWorkerProgress).stage,
            },
            "Inspection progress received",
          );

          options.onProgress?.(data as AvoWorkerProgress);
        }
      }
    };

    events.on("progress", onProgress);
    const cancelJob = () => {
      void this.redis
        .set(`avo:cancel:${job.id}`, "1", "EX", 600)
        .catch((error) => {
          logger.warn(
            { jobId: job.id, err: error },
            "Failed to cancel inspection job",
          );
        });
    };

    let rejectAborted!: (reason: Error) => void;
    const aborted = new Promise<never>((_resolve, reject) => {
      rejectAborted = reject;
    });

    void aborted.catch(() => undefined);
    const onAbort = () => {
      logger.debug(
        { event: "function.progress", jobId: job.id, stage: "cancelling" },
        "Cancelling inspection request",
      );

      cancelJob();
      rejectAborted(new DOMException("Avo inspection cancelled", "AbortError"));
    };

    options.signal?.addEventListener("abort", onAbort, { once: true });
    try {
      if (options.signal?.aborted) {
        cancelJob();
        options.signal.throwIfAborted();
      }

      const state = await job.getState();
      options.signal?.throwIfAborted();
      logger.debug(
        { event: "function.progress", jobId: job.id, state },
        "Inspection job state read",
      );

      if (state === "failed") {
        const storedJob = await Job.fromId(queue, job.id!);
        throw new Error(storedJob?.failedReason || "Avo inspection failed");
      }

      if (state === "completed") {
        const storedJob = await Job.fromId(queue, job.id!);
        const result = storedJob?.returnvalue;
        if (!isInspectionResult(result)) {
          logger.warn({ jobId: job.id }, "Cached inspection has no result");
          throw new Error("Avo inspection completed without a valid result");
        }

        for (const screenshot of result.screenshots) {
          options.onProgress?.({
            stage: "capturing",
            labelKey: "avo.siteLook.screenshotReady",
            screenshot,
          });
        }

        options.signal?.throwIfAborted();
        await cacheResult(result);
        logger.debug({ jobId: job.id }, "Avo inspection already completed");
        return result;
      }

      const timeout = Number(process.env.AVO_WORKER_WAIT_TIMEOUT_MS || 90000);
      const completed = await Promise.race([
        job.waitUntilFinished(events, timeout),
        aborted,
      ]);

      options.signal?.throwIfAborted();
      const result = isInspectionResult(completed)
        ? completed
        : (await Job.fromId(queue, job.id!))?.returnvalue;

      if (!isInspectionResult(result)) {
        logger.warn({ jobId: job.id }, "Inspection completed without a result");

        throw new Error("Avo inspection completed without a valid result");
      }

      logger.debug(
        { jobId: job.id, screenshotCount: result.screenshots.length },
        "Avo inspection completed",
      );

      await cacheResult(result);
      return result;
    } catch (error) {
      logger.error(
        { event: "function.error", err: error, jobId: job.id },
        "Inspection request failed",
      );

      cancelJob();
      throw error;
    } finally {
      logger.debug(
        {
          event: "function.return",
          jobId: job.id,
          aborted: options.signal?.aborted ?? false,
        },
        "Inspection request finished",
      );

      events.off("progress", onProgress);
      options.signal?.removeEventListener("abort", onAbort);
    }
  }
}
