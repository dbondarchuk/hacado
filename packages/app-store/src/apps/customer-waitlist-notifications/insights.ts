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
  const { CustomerWaitlistNotificationsJobProcessor } = await import(
    "./job-processor"
  );

  const appId = String(insightFactValue(insight.facts.notifierId) ?? "");
  const app = await ctx.services.connectedAppsService.getApp(appId);
  if (
    app.name !== "customer-waitlist-notifications" ||
    app.status !== "connected" ||
    !(app.data as CustomerWaitlistNotificationsConfiguration)
      ?.notifyOnSlotOpened
  )
    throw new Error("Waitlist notifications are unavailable");

  const processor = new CustomerWaitlistNotificationsJobProcessor(
    ctx.services.connectedAppsService.getAppServiceProps(appId),
  );

  await processor.scheduleOfferOpenedSlot(app, {
    memberId: String(insightFactValue(insight.facts.memberId)),
    windowStart: new Date(String(insightFactValue(insight.facts.windowStart))),
    windowEnd: new Date(String(insightFactValue(insight.facts.windowEnd))),
    executeAt: new Date(),
  });
}
