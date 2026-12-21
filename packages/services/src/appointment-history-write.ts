import type { AppointmentHistoryEntry } from "@hacado/types/booking";
import { type Db, ObjectId } from "mongodb";
import { createHash } from "node:crypto";
import { APPOINTMENTS_HISTORY_COLLECTION_NAME } from "./collections";

export async function writeAppointmentHistory(
  db: Db,
  organizationId: string,
  entry: Omit<AppointmentHistoryEntry, "_id" | "dateTime" | "organizationId">,
  options?: { idempotencyKey?: string },
): Promise<string> {
  const historyEntry = {
    ...entry,
    _id: options?.idempotencyKey
      ? createHash("sha256")
          .update(
            JSON.stringify([
              organizationId,
              entry.appointmentId,
              options.idempotencyKey,
            ]),
          )
          .digest("hex")
          .slice(0, 24)
      : new ObjectId().toString(),
    dateTime: new Date(),
    organizationId,
  } as AppointmentHistoryEntry;

  const history = db.collection<AppointmentHistoryEntry>(
    APPOINTMENTS_HISTORY_COLLECTION_NAME,
  );

  if (options?.idempotencyKey) {
    await history.updateOne(
      { _id: historyEntry._id, organizationId },
      { $setOnInsert: historyEntry },
      { upsert: true },
    );
  } else {
    await history.insertOne(historyEntry);
  }

  return historyEntry._id;
}
