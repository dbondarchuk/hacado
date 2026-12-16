import { getInsightAccessForUser } from "@hacado/avo-runtime/insight-access";
import { runInsightPreparation } from "@hacado/avo-runtime/insight-preparation";
import { processInsightPreparationJob } from "@hacado/services/avo-insights";
import { ServicesContainer } from "@hacado/services/container";
import type { AvoWorkerJob } from "./jobs";
export const prepareInsightMaterials: AvoWorkerJob<
  { preparationJobId: string },
  void
> = {
  validate(payload) {
    const id = (payload as { preparationJobId?: unknown })?.preparationJobId;
    if (typeof id !== "string" || !/^[a-f0-9-]{36}$/.test(id))
      throw new Error("Invalid preparation job");

    return { preparationJobId: id };
  },
  async execute(context, payload) {
    const services = ServicesContainer(context.organizationId, true);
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
          },
          AbortSignal.any([context.signal, AbortSignal.timeout(15 * 60000)]),
          access,
          job.attemptIds,
        );
      },
      { finalAttempt: context.finalAttempt },
    );
  },
};
