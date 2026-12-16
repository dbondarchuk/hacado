import { Queue, QueueEvents, Worker } from "bullmq";
import Redis from "ioredis";
import assert from "node:assert/strict";
import { randomBytes, randomUUID } from "node:crypto";
import { test } from "node:test";

const redisUrl = process.env.AVO_WORKER_TEST_REDIS_URL;

test(
  "cancellation is request-scoped while completed read-only results are cached",
  {
    skip:
      !redisUrl &&
      "Set AVO_WORKER_TEST_REDIS_URL to run the Redis integration test",
    timeout: 15000,
  },
  async (t) => {
    const queueName = `avo-worker-test-${randomUUID()}`;
    const oldQueueName = process.env.AVO_WORKER_QUEUE_NAME;
    process.env.AVO_WORKER_QUEUE_NAME = queueName;
    const { AvoWorkerService } = await import("./avo-worker.service");
    const connection = new Redis(redisUrl!, { maxRetriesPerRequest: null });
    const eventClients = new Set<QueueEvents>();
    const waitUntilReady = QueueEvents.prototype.waitUntilReady;
    t.mock.method(
      QueueEvents.prototype,
      "waitUntilReady",
      function (this: QueueEvents) {
        eventClients.add(this);
        return waitUntilReady.call(this);
      },
    );

    const queue = new Queue(queueName, { connection });
    const jobs: Array<{ id: string; requestId: string }> = [];
    let releaseWork!: () => void;
    const gate = new Promise<void>((resolve) => {
      releaseWork = resolve;
    });

    let twoJobsStarted!: () => void;
    const started = new Promise<void>((resolve) => {
      twoJobsStarted = resolve;
    });

    const worker = new Worker(
      queueName,
      async (job) => {
        jobs.push({ id: job.id!, requestId: job.data.requestId });
        if (jobs.length === 2) twoJobsStarted();
        await gate;
        if (await connection.exists(`avo:cancel:${job.id}`)) {
          throw new Error("Inspection cancelled");
        }

        return {
          url: job.data.payload.url,
          finalUrl: job.data.payload.url,
          screenshots: [],
          styles: {},
          fonts: [],
          colors: [],
          outline: [],
          title: job.data.requestId,
        };
      },
      { connection, concurrency: 2 },
    );

    let startTimeout: ReturnType<typeof setTimeout> | undefined;
    t.after(async () => {
      releaseWork();
      clearTimeout(startTimeout);
      await worker.close();
      await Promise.all([...eventClients].map((events) => events.close()));
      await queue.obliterate({ force: true });
      const keys = jobs.flatMap((job) => [
        `avo:cancel:${job.id}`,
        `avo:inspection-result:${job.id.slice(0, 64)}`,
      ]);

      if (keys.length) await connection.del(...new Set(keys));
      await queue.close();
      await connection.quit();
      if (oldQueueName === undefined) delete process.env.AVO_WORKER_QUEUE_NAME;
      else process.env.AVO_WORKER_QUEUE_NAME = oldQueueName;
    });

    const service = new AvoWorkerService(
      randomBytes(12).toString("hex"),
      connection,
    );

    const input = {
      url: "https://example.com",
      capture: { desktop: false, mobile: false },
    };

    const controller = new AbortController();
    const first = service.inspectSite(input, {
      requestId: "first-request",
      signal: controller.signal,
    });

    const firstRejected = assert.rejects(first, { name: "AbortError" });
    const second = service.inspectSite(input, { requestId: "second-request" });
    await Promise.race([
      started,
      new Promise<never>((_resolve, reject) => {
        startTimeout = setTimeout(
          () =>
            reject(
              new Error("Independent requests did not start separate jobs"),
            ),
          3000,
        );
      }),
    ]);

    clearTimeout(startTimeout);

    controller.abort();
    await firstRejected;
    const firstJob = jobs.find((job) => job.requestId === "first-request")!;
    assert.equal(await connection.get(`avo:cancel:${firstJob.id}`), "1");
    assert.equal(jobs.length, 2);
    assert.notEqual(jobs[0]?.id, jobs[1]?.id);
    releaseWork();
    const result = await second;
    assert.equal(result.title, "second-request");
    const cached = await service.inspectSite(input, {
      requestId: "cached-request",
    });

    assert.deepEqual(cached, result);
    assert.equal(jobs.length, 2);

    const refreshed = await service.inspectSite(input, {
      requestId: "refreshed-request",
      forceRefresh: true,
    });

    assert.equal(refreshed.title, "refreshed-request");
    assert.equal(jobs.length, 3);
    const otherOrganization = new AvoWorkerService(
      randomBytes(12).toString("hex"),
      connection,
    );

    const separate = await otherOrganization.inspectSite(input, {
      requestId: "other-org-request",
    });

    assert.equal(separate.title, "other-org-request");
    assert.equal(jobs.length, 4);
  },
);
