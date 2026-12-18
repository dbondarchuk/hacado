import type { TEditorConfiguration } from "@hacado/builder/editor-types";
import { getLoggerFactory } from "@hacado/logger";
import { HeadingPropsDefaults } from "@hacado/page-builder/blocks/defaults";
import { Worker } from "bullmq";
import { randomUUID } from "node:crypto";
import { generateProspectDemoPage } from "./lib/generate";
import { getProspectAssetsService } from "./lib/prospects/assets";
import { untilAborted } from "./lib/prospects/cancellation";
import { QUEUE_NAME, prospectsRedisConnection } from "./lib/prospects/queue";
import { getProspectRecordsService } from "./lib/prospects/records";
import { getProspectsService } from "./lib/prospects/service";
import { getProspectServicesService } from "./lib/prospects/services";
import { demoContext, prospectSite } from "./lib/types";

const logger = getLoggerFactory("ProspectDemoWorker")("worker");
logger.info(
  { event: "worker.starting", queue: QUEUE_NAME, concurrency: 1 },
  "Starting prospect demo worker",
);

function seedDocument(text: string): TEditorConfiguration {
  const heading = structuredClone(HeadingPropsDefaults()) as unknown as {
    props: {
      children: Array<{
        data: {
          props: { children: Array<{ data: { props: { text: string } } }> };
        };
      }>;
    };
  };

  heading.props.children[0].data.props.children[0].data.props.text = text;
  return {
    id: randomUUID(),
    type: "PageLayout",
    data: {
      fontFamily: "PRIMARY",
      fullWidth: true,
      children: [{ id: randomUUID(), type: "Heading", data: heading }],
    },
  } as TEditorConfiguration;
}

const worker = new Worker(
  QUEUE_NAME,
  async (queued) => {
    const jobId = String(queued.data.jobId);
    const jobLogger = getLoggerFactory("ProspectDemoWorker", undefined, {
      jobId,
    })("job");

    const started = Date.now();
    jobLogger.info(
      {
        event: "job.started",
        queueJobId: queued.id,
        attempt: queued.attemptsMade + 1,
      },
      "Generation job picked up",
    );

    const service = await getProspectsService();
    // BullMQ holds the active lock, including when recovering a stalled job.
    const claimed = await service.claimJob(jobId);
    const previous = claimed ? null : await service.getJob(jobId);
    const job = claimed ?? (previous?.status === "running" ? previous : null);
    if (!job) {
      jobLogger.info(
        {
          event: "job.skipped",
          status: previous?.status ?? "missing",
          durationMs: Date.now() - started,
        },
        "Generation job is no longer runnable",
      );

      queued.opts.removeOnComplete = true;
      return;
    }

    if (!(await service.beginGeneration(job.demoId, jobId))) {
      jobLogger.warn(
        {
          event: "job.skipped",
          demoId: job.demoId,
          durationMs: Date.now() - started,
        },
        "Could not start generation for prospect",
      );

      queued.opts.removeOnComplete = true;
      return;
    }

    const controller = new AbortController();
    let stage: "context" | "home" | "booking" | "save" = "context";
    jobLogger.info(
      { event: "job.claimed", demoId: job.demoId, recovered: !claimed },
      "Generation job claimed",
    );

    let checking = false;
    const timer = setInterval(() => {
      if (checking) return;

      checking = true;
      void service
        .getJob(jobId)
        .then((current) => {
          if (!current || current.status === "cancelled") {
            jobLogger.info(
              {
                event: "job.cancellation_observed",
                demoId: job.demoId,
                status: current?.status ?? "missing",
              },
              "Stopping generation",
            );

            controller.abort();
          }
        })
        .catch((error) =>
          jobLogger.warn(
            {
              event: "job.cancellation_check_failed",
              demoId: job.demoId,
              errorType: error instanceof Error ? error.name : "unknown",
            },
            "Could not check generation cancellation",
          ),
        )
        .finally(() => {
          checking = false;
        });
    }, 1000);

    try {
      const demo = await service.get(job.demoId);
      if (!demo) throw new Error("Demo not found");

      const prospect = await (
        await getProspectRecordsService()
      ).get(demo.prospectId);

      if (!prospect || prospect.deleting) throw new Error("Prospect not found");

      const siteProspect = prospectSite(
        prospect,
        await (await getProspectServicesService()).list(demo.prospectId),
      );

      const brief = demoContext(siteProspect, demo.settings);

      const images = (
        await (await getProspectAssetsService()).list(demo.prospectId)
      )
        .filter((asset) => asset.contentType.startsWith("image/"))
        .map(({ name, url }) => ({ name, url }));

      jobLogger.info(
        {
          event: "job.context_loaded",
          prospectId: demo.prospectId,
          imageCount: images.length,
          hasDraft: Boolean(demo.draft),
          revision: demo.revision,
        },
        "Prospect context loaded",
      );

      const progress = (page: "home" | "booking", conversationId: string) => ({
        conversationId,
        onToolStep: (step: { tool?: string; phase: "start" | "done" }) => {
          if (step.phase === "start") {
            jobLogger.info(
              {
                event: "generation.tool_started",
                prospectId: demo.prospectId,
                page,
                conversationId,
                tool: step.tool,
              },
              "AI tool started",
            );
          } else {
            jobLogger.debug(
              {
                event: "generation.tool_finished",
                prospectId: demo.prospectId,
                page,
                conversationId,
                tool: step.tool,
              },
              "AI tool finished",
            );
          }
        },
        onResponse: (result: {
          conversationId: string;
          status: string;
          model: string;
          provider: string;
          operationCount: number;
          validationIssueCount: number;
          validationIssuePaths: string[];
        }) =>
          jobLogger.info(
            {
              event: "generation.response",
              prospectId: demo.prospectId,
              page,
              ...result,
            },
            "AI response received",
          ),
      });

      let pageStarted = Date.now();
      let qualityNotes: string[] = [];
      let conversationId = randomUUID();
      stage = "home";
      jobLogger.info(
        {
          event: "generation.page_started",
          prospectId: demo.prospectId,
          page: "home",
          conversationId,
        },
        "Generating page",
      );

      const home = await untilAborted(
        () =>
          generateProspectDemoPage({
            document:
              (demo.draft?.home as TEditorConfiguration | undefined) ??
              seedDocument(brief.businessName),
            brief,
            page: "home",
            instruction: job.instruction,
            images,
            newProspectId: demo.draft ? undefined : demo._id,
            homeWorkflow: true,
            onHomeReview: (notes) => {
              qualityNotes = notes;
            },
            onHomePhase: (phase, details) =>
              jobLogger.info(
                {
                  event: `generation.home_${phase.replaceAll(".", "_")}`,
                  prospectId: demo.prospectId,
                  ...details,
                },
                "Home design workflow",
              ),
            abortSignal: controller.signal,
            ...progress("home", conversationId),
          }),
        controller.signal,
      );

      jobLogger.info(
        {
          event: "generation.page_completed",
          prospectId: demo.prospectId,
          page: "home",
          durationMs: Date.now() - pageStarted,
        },
        "Page generated",
      );

      pageStarted = Date.now();
      conversationId = randomUUID();
      stage = "booking";
      jobLogger.info(
        {
          event: "generation.page_started",
          prospectId: demo.prospectId,
          page: "booking",
          conversationId,
        },
        "Generating page",
      );

      const booking = await untilAborted(
        () =>
          generateProspectDemoPage({
            document:
              (demo.draft?.booking as TEditorConfiguration | undefined) ??
              seedDocument(`Book with ${brief.businessName}`),
            brief,
            page: "booking",
            instruction: job.instruction,
            images,
            newProspectId: demo.draft ? undefined : demo._id,
            abortSignal: controller.signal,
            ...progress("booking", conversationId),
          }),
        controller.signal,
      );

      jobLogger.info(
        {
          event: "generation.page_completed",
          prospectId: demo.prospectId,
          page: "booking",
          durationMs: Date.now() - pageStarted,
        },
        "Page generated",
      );

      if ((await service.getJob(jobId))?.status !== "running") {
        jobLogger.info(
          {
            event: "job.cancelled",
            prospectId: demo.prospectId,
            durationMs: Date.now() - started,
          },
          "Generation stopped before saving",
        );

        queued.opts.removeOnComplete = true;
        return;
      }

      stage = "save";
      const saved = await service.saveGeneratedDraft(
        demo._id,
        demo.revision,
        jobId,
        { prospect: siteProspect, settings: demo.settings, home, booking },
      );

      if (!saved.matchedCount) {
        throw new Error(
          "The demo changed while generation was running; retry using the latest draft.",
        );
      }

      await service.updateJob(job._id, "completed", undefined, qualityNotes);
      jobLogger.info(
        {
          event: "job.completed",
          prospectId: demo.prospectId,
          durationMs: Date.now() - started,
        },
        "Generation draft saved",
      );
    } catch (error) {
      const current = await service.getJob(jobId);
      if (!current || current.status === "cancelled") {
        jobLogger.info(
          {
            event: "job.cancelled",
            demoId: job.demoId,
            durationMs: Date.now() - started,
          },
          "Generation cancelled",
        );

        queued.opts.removeOnComplete = true;
        return;
      }

      jobLogger.error(
        {
          event: "job.processing_failed",
          demoId: job.demoId,
          stage,
          errorType: error instanceof Error ? error.name : "unknown",
          durationMs: Date.now() - started,
        },
        "Generation failed; details are available in the prospect job record",
      );

      await service.updateJob(
        job._id,
        "failed",
        error instanceof Error ? error.message : "Generation failed",
      );

      throw error;
    } finally {
      clearInterval(timer);
      controller.abort();
    }
  },
  { connection: prospectsRedisConnection(), concurrency: 1 },
);

worker.on("failed", (job, error) =>
  logger.error(
    {
      event: "job.failed",
      jobId: job?.data?.jobId ?? job?.id,
      errorType: error.name,
    },
    "Demo generation failed",
  ),
);

worker.on("error", (error) =>
  logger.error(
    {
      event: "worker.error",
      errorType: error.name,
      errorCode: "code" in error ? error.code : undefined,
    },
    "Demo worker error",
  ),
);

worker.on("ready", () =>
  logger.info(
    { event: "worker.ready", queue: QUEUE_NAME },
    "Prospect demo worker ready",
  ),
);

worker.on("stalled", (jobId) =>
  logger.warn({ event: "job.stalled", jobId }, "Generation job stalled"),
);

async function shutdown() {
  await logger.info(
    { event: "worker.stopping" },
    "Stopping prospect demo worker",
  );

  await worker.close();
  await logger.info(
    { event: "worker.stopped" },
    "Prospect demo worker stopped",
  );

  process.exit(0);
}

process.on("SIGTERM", shutdown);
process.on("SIGINT", shutdown);
