import { getLoggerFactory } from "@hacado/logger";
import { getRedisClient } from "@hacado/services/bullmq";
import type { AvoTaskEvent, AvoTaskOwner, AvoTaskStatus } from "./tasks";

export type AvoTaskUpdate = {
  taskId: string;
  event?: AvoTaskEvent;
  status?: AvoTaskStatus;
  revision?: number;
  seen?: boolean;
  refreshBadge?: boolean;
  resync?: boolean;
};

export function avoTaskChannel(owner: AvoTaskOwner) {
  return `avo:task-events:${owner.organizationId}:${owner.userId}`;
}

export async function publishAvoTaskUpdate(
  owner: AvoTaskOwner,
  update: AvoTaskUpdate,
) {
  try {
    await getRedisClient().publish(
      avoTaskChannel(owner),
      JSON.stringify(update),
    );
  } catch (error) {
    getLoggerFactory(
      "AvoTaskEvents",
      owner.organizationId,
    )("publish").warn(
      { err: error, taskId: update.taskId },
      "Could not publish task update",
    );
  }
}
