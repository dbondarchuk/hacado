import { getLoggerFactory } from "@hacado/logger";
import { AvoInsightsService } from "../../avo-insights/service";
import type { EventHandler } from "./types";

export const avoInsightsHandler: EventHandler = {
  name: "avo-insights",
  async run({ envelope, services }) {
    const logger = getLoggerFactory(
      "AvoInsightsEventHandler",
      envelope.organizationId,
    )("run");

    logger.debug(
      { event: "function.enter", sourceEvent: envelope.type },
      "Checking insight event",
    );

    const service = new AvoInsightsService(envelope.organizationId, services);
    if (!(await service.settings()).enabled) {
      logger.debug(
        {
          event: "function.return",
          sourceEvent: envelope.type,
          reason: "disabled",
        },
        "Insight event skipped",
      );

      return;
    }

    // Provider declarations own their event subscriptions, including app events.
    const detectors = await service.detectors(new Date());
    if (
      !detectors.some((detector) =>
        detector.events.some((pattern) =>
          pattern.endsWith("*")
            ? envelope.type.startsWith(pattern.slice(0, -1))
            : pattern === envelope.type,
        ),
      )
    ) {
      logger.debug(
        {
          event: "function.return",
          sourceEvent: envelope.type,
          reason: "no_matching_detector",
        },
        "Insight event skipped",
      );

      return;
    }

    // Deduplication is only an optimization. Mongo occurrence keys and reconciliation provide correctness.
    await services.jobService.scheduleJob({
      type: "core",
      requestType: "avo-insights",
      executeAt: new Date(Date.now() + 5000),
      payload: { event: envelope.type },
      deduplication: {
        id: `avo-insights-${envelope.organizationId}-${envelope.type}`,
        ttl: 5000,
      },
    });

    logger.debug(
      { event: "function.return", sourceEvent: envelope.type },
      "Insight event evaluation scheduled",
    );
  },
};
