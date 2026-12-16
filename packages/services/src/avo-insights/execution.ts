import { getLoggerFactory } from "@hacado/logger";
import type { InsightExecution } from "@hacado/types/avo-insights";
import type { Collection } from "mongodb";

/** Claim before effects. An uncertain outcome is never eligible for an automatic repeat. */
export async function runInsightExecution(
  collection: Collection<InsightExecution>,
  record: InsightExecution,
  execute: () => Promise<void>,
): Promise<InsightExecution> {
  const logger = getLoggerFactory(
    "AvoInsightsExecution",
    record.organizationId,
  )("run");

  logger.debug(
    {
      event: "function.enter",
      executionId: record._id,
      insightId: record.insightId,
      preparationId: record.preparationId,
    },
    "Insight execution requested",
  );

  const filter = { _id: record._id, organizationId: record.organizationId };
  const existing = await collection.findOne(filter);
  if (existing) {
    logger.debug(
      {
        event: "function.return",
        executionId: record._id,
        status: existing.status,
      },
      "Insight execution already claimed",
    );

    return existing;
  }

  try {
    await collection.insertOne(record);
  } catch (error) {
    if ((error as { code?: number }).code !== 11000) {
      logger.error(
        { err: error, executionId: record._id, insightId: record.insightId },
        "Insight execution claim failed",
      );

      throw error;
    }

    const claimed = await collection.findOne(filter);
    if (!claimed) {
      logger.error(
        { err: error, executionId: record._id, insightId: record.insightId },
        "Conflicting insight execution could not be loaded",
      );

      throw error;
    }

    logger.debug(
      {
        event: "function.return",
        executionId: record._id,
        status: claimed.status,
      },
      "Concurrent insight execution already claimed",
    );

    return claimed;
  }

  try {
    await execute();
    record.status = "queued";
    await collection.updateOne(filter, {
      $set: { status: record.status, updatedAt: new Date() },
    });

    logger.debug(
      {
        event: "function.return",
        executionId: record._id,
        insightId: record.insightId,
        status: record.status,
      },
      "Insight execution queued",
    );

    return record;
  } catch (error) {
    record.status = "unknown";
    logger.error(
      {
        event: "function.error",
        err: error,
        executionId: record._id,
        insightId: record.insightId,
        status: record.status,
      },
      "Insight execution outcome unknown",
    );

    await collection.updateOne(filter, {
      $set: { status: record.status, updatedAt: new Date() },
    });

    throw error;
  }
}
