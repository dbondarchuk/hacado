import { getInsightAccessForUser } from "@hacado/avo-runtime/insight-access";
import { runInsightPreparation } from "@hacado/avo-runtime/insight-preparation";
import { getLoggerFactory } from "@hacado/logger";
import { processInsightPreparationJob } from "@hacado/services/avo-insights";
import { ServicesContainer } from "@hacado/services/container";
import type { AvoWorkerJob } from "./jobs";
export const prepareInsightMaterials: AvoWorkerJob<
  { preparationJobId: string },
  void
> = {
  validate(payload) {
    const id = (payload as { preparationJobId?: unknown })?.preparationJobId;
    if (typeof id !== "string" || !/^[a-f0-9-]{36}$/.test(id)) {
      getLoggerFactory("AvoWorkerInsight")("validate").warn(
        { reason: "invalid_job_id" },
        "Insight preparation payload rejected",
      );

      throw new Error("Invalid preparation job");
    }

    return { preparationJobId: id };
  },
  async execute(context, payload) {
    const logger = getLoggerFactory(
      "AvoWorkerInsight",
      context.organizationId,
      { requestId: context.requestId },
    )("execute");

    logger.debug(
      {
        event: "function.enter",
        preparationJobId: payload.preparationJobId,
        finalAttempt: context.finalAttempt,
      },
      "Insight worker job started",
    );

    const services = ServicesContainer(context.organizationId, true);
    try {
      await processInsightPreparationJob(
        context.organizationId,
        services,
        payload.preparationJobId,
        async (job) => {
          const access = await getInsightAccessForUser(job.user, services);
          await runInsightPreparation(
            {
              insightId: job.insightId,
              revision: job.revision,
              assets: job.assets,
              brief: job.brief,
              materialBindings: job.materialBindings,
            },
            AbortSignal.any([context.signal, AbortSignal.timeout(15 * 60000)]),
            access,
            job.attemptIds,
          );
        },
        { finalAttempt: context.finalAttempt },
      );

      logger.debug(
        {
          event: "function.return",
          preparationJobId: payload.preparationJobId,
        },
        "Insight worker job finished",
      );
    } catch (error) {
      logger.error(
        {
          event: "function.error",
          err: error,
          preparationJobId: payload.preparationJobId,
        },
        "Insight worker job failed",
      );

      throw error;
    }
  },
};
