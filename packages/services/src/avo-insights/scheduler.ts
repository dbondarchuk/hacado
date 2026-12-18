import { getLoggerFactory } from "@hacado/logger";
import type { Organization } from "@hacado/types/organizations";
import type { IServicesContainer } from "@hacado/types/services";
import { getDbConnection } from "../database";
import { AvoInsightsService, insightCollections } from "./service";

/** Startup/hourly discovery also picks up organizations that have never opened the dashboard. */
export async function reconcileInsightSchedulers(
  getServices: (id: string) => IServicesContainer,
) {
  const logger = getLoggerFactory("AvoInsightsScheduler")("reconcile");
  const startedAt = Date.now();
  logger.debug(
    { event: "function.enter" },
    "Insight scheduler reconciliation started",
  );

  const db = await getDbConnection();
  const configured = (process.env.AVO_INSIGHTS_ORGANIZATIONS ?? "")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);

  const ids = new Set(configured);
  for await (const setting of db
    .collection<{ organizationId: string }>(insightCollections.settings)
    .find({}, { projection: { organizationId: 1 } })
    .batchSize(100)) {
    ids.add(setting.organizationId);
  }

  if (process.env.AVO_INSIGHTS_ENABLED !== "false") {
    for await (const org of db
      .collection<Organization>("organizations")
      .find({ isInstalled: true })
      .batchSize(100)) {
      ids.add(String(org._id));
    }
  }

  let enabledCount = 0;
  let disabledCount = 0;
  for (const id of ids) {
    const service = new AvoInsightsService(id, getServices(id));
    try {
      if ((await service.settings()).enabled) {
        await service.ensureScheduler();
        enabledCount++;
      } else {
        await service.services.jobService.removeRepeatableJob(
          `avo-insights-${id}`,
        );

        disabledCount++;
      }
    } catch (error) {
      getLoggerFactory(
        "AvoInsightsScheduler",
        id,
      )("reconcile").error(
        { err: error },
        "Insight scheduler reconciliation failed",
      );

      throw error;
    }
  }

  logger.debug(
    {
      event: "function.return",
      organizationCount: ids.size,
      enabledCount,
      disabledCount,
      durationMs: Date.now() - startedAt,
    },
    "Insight schedulers reconciled",
  );
}
