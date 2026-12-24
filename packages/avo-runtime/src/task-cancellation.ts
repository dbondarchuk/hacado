import { getRedisClient } from "@hacado/services/bullmq";
import type { AvoTaskOwner } from "./tasks";

function key(owner: AvoTaskOwner, id: string) {
  return `avo:task-cancel:${owner.organizationId}:${owner.userId}:${id}`;
}

export async function requestAvoTaskCancellation(
  owner: AvoTaskOwner,
  id: string,
) {
  await getRedisClient().set(key(owner, id), "1", "EX", 86400);
}

export async function isAvoTaskCancellationRequested(
  owner: AvoTaskOwner,
  id: string,
) {
  return (await getRedisClient().exists(key(owner, id))) > 0;
}
