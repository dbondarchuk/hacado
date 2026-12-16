import type { IServicesContainer } from "@hacado/types/services";
import { AvoInsightsService } from "../avo-insights/service";
import { processSmsVerificationCoreJob } from "./sms-verification";

export type CoreJobProcessorContext = {
  organizationId: string;
  jobId: string;
  services: IServicesContainer;
  payload: unknown;
};

export type CoreJobProcessor = (ctx: CoreJobProcessorContext) => Promise<void>;

/** BuiltInApps-style map: core requestType → processor. */
export const CoreJobProcessors: Record<string, CoreJobProcessor> = {
  "avo-insights": async ({ organizationId, services, payload }) => {
    const event =
      payload &&
      typeof payload === "object" &&
      "event" in payload &&
      typeof payload.event === "string"
        ? payload.event
        : undefined;

    const force = !!(
      payload &&
      typeof payload === "object" &&
      "force" in payload &&
      payload.force === true
    );

    await new AvoInsightsService(organizationId, services).evaluate({
      event,
      force,
      trigger:
        payload &&
        typeof payload === "object" &&
        "trigger" in payload &&
        payload.trigger === "manual"
          ? "manual"
          : "automatic",
    });
  },
  "sms-verification": processSmsVerificationCoreJob,
};
