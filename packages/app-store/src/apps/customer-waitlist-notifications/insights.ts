import { getLoggerFactory } from "@hacado/logger";
import type {
  InsightCandidate,
  InsightDetectorContext,
} from "@hacado/types/avo-insights";
import { insightFactValue } from "@hacado/types/avo-insights";
import type { CustomerWaitlistNotificationsConfiguration } from "./models";

export async function queueWaitlistInsightOffer(
  ctx: InsightDetectorContext,
  insight: InsightCandidate,
) {
  const logger = getLoggerFactory(
    "AvoWaitlistOffer",
    ctx.organizationId,
  )("queue");

  logger.debug(
    { event: "function.enter", detectorId: insight.detectorId },
    "Preparing waitlist insight offer",
  );

  const { CustomerWaitlistNotificationsJobProcessor } = await import(
    "./job-processor"
  );

  const appId = String(insightFactValue(insight.facts.notifierId) ?? "");
  logger.debug({ appId }, "Loading waitlist notification app");
  const app = await ctx.services.connectedAppsService.getApp(appId);
  if (
    app.name !== "customer-waitlist-notifications" ||
    app.status !== "connected" ||
    !(app.data as CustomerWaitlistNotificationsConfiguration)
      ?.notifyOnSlotOpened
  ) {
    logger.warn(
      { appId, reason: "app_unavailable" },
      "Waitlist insight offer rejected",
    );

    throw new Error("Waitlist notifications are unavailable");
  }

  const processor = new CustomerWaitlistNotificationsJobProcessor(
    ctx.services.connectedAppsService.getAppServiceProps(appId),
  );

  logger.debug({ appId }, "Scheduling waitlist offer job");
  try {
    await processor.scheduleOfferOpenedSlot(app, {
      memberId: String(insightFactValue(insight.facts.memberId)),
      windowStart: new Date(
        String(insightFactValue(insight.facts.windowStart)),
      ),
      windowEnd: new Date(String(insightFactValue(insight.facts.windowEnd))),
      executeAt: new Date(),
    });

    logger.debug(
      { event: "function.return", appId },
      "Waitlist insight offer scheduled",
    );
  } catch (error) {
    logger.error(
      { event: "function.error", err: error, appId },
      "Waitlist insight offer scheduling failed",
    );

    throw error;
  }
}
