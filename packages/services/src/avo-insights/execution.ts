import type { InsightExecution } from "@hacado/types/avo-insights";
import type { Collection } from "mongodb";

/** Claim before effects. An uncertain outcome is never eligible for an automatic repeat. */
export async function runInsightExecution(
  collection: Collection<InsightExecution>,
  record: InsightExecution,
  execute: () => Promise<void>,
): Promise<InsightExecution> {
  const filter = { _id: record._id, organizationId: record.organizationId };
  const existing = await collection.findOne(filter);
  if (existing) return existing;

  try {
    await collection.insertOne(record);
  } catch (error) {
    if ((error as { code?: number }).code !== 11000) throw error;

    const claimed = await collection.findOne(filter);
    if (!claimed) throw error;

    return claimed;
  }

  try {
    await execute();
    record.status = "queued";
    await collection.updateOne(filter, {
      $set: { status: record.status, updatedAt: new Date() },
    });

    return record;
  } catch (error) {
    record.status = "unknown";
    await collection.updateOne(filter, {
      $set: { status: record.status, updatedAt: new Date() },
    });

    throw error;
  }
}
