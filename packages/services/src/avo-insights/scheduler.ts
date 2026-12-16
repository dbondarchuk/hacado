import type { Organization } from "@hacado/types/organizations";
import type { IServicesContainer } from "@hacado/types/services";
import { getDbConnection } from "../database";
import { AvoInsightsService, insightCollections } from "./service";

/** Startup/hourly discovery also picks up organizations that have never opened the dashboard. */
export async function reconcileInsightSchedulers(
  getServices: (id: string) => IServicesContainer,
) {
  const db = await getDbConnection();
  const stored = await db
    .collection<{
      organizationId: string;
      enabled: boolean;
    }>(insightCollections.settings)
    .find({})
    .toArray();

  const configured = (process.env.AVO_INSIGHTS_ORGANIZATIONS ?? "")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);

  const ids = new Set([...configured, ...stored.map((s) => s.organizationId)]);
  if (process.env.AVO_INSIGHTS_ENABLED !== "false") {
    for await (const org of db
      .collection<Organization>("organizations")
      .find({ isInstalled: true })
      .batchSize(100))
      ids.add(String(org._id));
  }

  for (const id of ids) {
    const service = new AvoInsightsService(id, getServices(id));
    if ((await service.settings()).enabled) await service.ensureScheduler();
    else
      await service.services.jobService.removeRepeatableJob(
        `avo-insights-${id}`,
      );
  }
}
