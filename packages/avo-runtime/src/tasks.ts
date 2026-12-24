import { getDbConnection } from "@hacado/services/database";
import { publishAvoTaskUpdate } from "./task-events";

export type AvoTaskStatus =
  | "running"
  | "waiting_for_answer"
  | "waiting_for_browser"
  | "completed"
  | "failed"
  | "cancelled";

export type AvoTaskEvent = {
  id: string;
  type: string;
  data: unknown;
  createdAt: Date;
};

export type AvoTask = {
  _id: string;
  organizationId: string;
  userId: string;
  conversationId: string;
  userMessageId?: string;
  status: AvoTaskStatus;
  revision: number;
  executionId?: string | null;
  startedAt?: Date | null;
  unseenEventId?: string | null;
  browserClaimId?: string | null;
  browserClaimProposalId?: string | null;
  browserAppliedIds?: string[];
  pendingNotifications?: Array<{ eventId: string; memberId: string }>;
  events: AvoTaskEvent[];
  continuation?: unknown;
  createdAt: Date;
  updatedAt: Date;
};

export type AvoTaskOwner = { organizationId: string; userId: string };

const transitions: Record<AvoTaskStatus, readonly AvoTaskStatus[]> = {
  running: [
    "waiting_for_answer",
    "waiting_for_browser",
    "completed",
    "failed",
    "cancelled",
  ],
  waiting_for_answer: ["running", "cancelled"],
  waiting_for_browser: ["running", "completed", "cancelled"],
  completed: [],
  failed: [],
  cancelled: [],
};

export function canTransitionAvoTask(from: AvoTaskStatus, to: AvoTaskStatus) {
  return transitions[from].includes(to);
}

async function tasks() {
  return (await getDbConnection()).collection<AvoTask>("avo_tasks");
}

export async function createAvoTask(task: AvoTask): Promise<void> {
  if (task.status !== "running" || task.revision !== 0 || task.events.length) {
    throw new Error("Invalid initial Avo task");
  }

  await (await tasks()).insertOne(task);
}

export async function getAvoTask(owner: AvoTaskOwner, id: string) {
  return (await tasks()).findOne({ _id: id, ...owner });
}

export async function findAvoTaskForMessage(
  owner: AvoTaskOwner,
  conversationId: string,
  userMessageId: string,
) {
  return (await tasks())
    .find({ ...owner, conversationId, userMessageId })
    .sort({ updatedAt: -1 })
    .limit(1)
    .next();
}

export async function listAvoTasks(owner: AvoTaskOwner, limit = 20) {
  return (await tasks())
    .find(owner)
    .sort({ updatedAt: -1, _id: 1 })
    .limit(Math.max(1, Math.min(100, Math.floor(limit) || 20)))
    .toArray();
}

export async function countUnseenAvoTasks(owner: AvoTaskOwner) {
  return (await tasks()).countDocuments({
    ...owner,
    unseenEventId: { $ne: null },
  });
}

/** Reconcile tasks saved before their queue job could be created. */
export async function listUnclaimedAvoTasks(limit = 100) {
  return (await tasks())
    .find({ status: "running", executionId: null })
    .sort({ createdAt: 1 })
    .limit(Math.max(1, Math.min(1000, Math.floor(limit) || 100)))
    .toArray();
}

export async function listExpiredAvoTasks(before: Date, limit = 100) {
  return (await tasks())
    .find({
      status: "running",
      executionId: { $ne: null },
      startedAt: { $lt: before },
    })
    .sort({ startedAt: 1 })
    .limit(Math.max(1, Math.min(1000, Math.floor(limit) || 100)))
    .toArray();
}

export async function listAvoTasksWithNotifications(limit = 100) {
  return (await tasks())
    .find({ "pendingNotifications.eventId": { $exists: true } })
    .limit(Math.max(1, Math.min(1000, Math.floor(limit) || 100)))
    .toArray();
}

export async function clearAvoTaskNotification(
  owner: AvoTaskOwner,
  id: string,
  eventId: string,
) {
  await (
    await tasks()
  ).updateOne(
    { _id: id, ...owner },
    { $pull: { pendingNotifications: { eventId } } },
  );
}

/** A redelivered job must never execute a turn that another worker claimed. */
export async function claimAvoTask(input: {
  owner: AvoTaskOwner;
  id: string;
  revision: number;
  executionId: string;
}): Promise<boolean> {
  const now = new Date();
  const result = await (
    await tasks()
  ).updateOne(
    {
      _id: input.id,
      ...input.owner,
      revision: input.revision,
      status: "running",
      executionId: null,
    },
    {
      $set: { executionId: input.executionId, startedAt: now, updatedAt: now },
    },
  );

  return result.modifiedCount === 1;
}

/** Persist a progress event only while the turn is still running. */
export async function appendAvoTaskEvent(input: {
  owner: AvoTaskOwner;
  id: string;
  event: AvoTaskEvent;
}): Promise<boolean> {
  const result = await (
    await tasks()
  ).updateOne(
    {
      _id: input.id,
      ...input.owner,
      status: "running",
      "events.id": { $ne: input.event.id },
    },
    {
      $set: { updatedAt: new Date() },
      $push: { events: input.event },
    },
  );

  if (result.modifiedCount === 1) {
    void publishAvoTaskUpdate(input.owner, {
      taskId: input.id,
      event: input.event,
    });
  }

  return result.modifiedCount === 1;
}

export async function markAvoTaskSeen(
  owner: AvoTaskOwner,
  id: string,
  eventId: string,
) {
  const result = await (
    await tasks()
  ).updateOne(
    { _id: id, ...owner, unseenEventId: eventId },
    { $set: { unseenEventId: null } },
  );

  if (result.modifiedCount === 1) {
    void publishAvoTaskUpdate(owner, { taskId: id, seen: true });
  }

  return result.modifiedCount === 1;
}

export async function markAvoTasksSeen(
  owner: AvoTaskOwner,
  entries: Array<{ id: string; eventId: string }>,
) {
  if (!entries.length) return 0;

  const result = await (
    await tasks()
  ).updateMany(
    {
      ...owner,
      $or: entries.map(({ id, eventId }) => ({
        _id: id,
        unseenEventId: eventId,
      })),
    },
    { $set: { unseenEventId: null } },
  );

  if (result.modifiedCount) {
    void publishAvoTaskUpdate(owner, { taskId: "", seen: true });
  }

  return result.modifiedCount;
}

/** Once claimed, a browser action cannot be claimed again after a tab crash. */
export async function claimAvoBrowserAction(input: {
  owner: AvoTaskOwner;
  id: string;
  revision: number;
  claimId: string;
  proposalId: string;
}) {
  const result = await (
    await tasks()
  ).updateOne(
    {
      _id: input.id,
      ...input.owner,
      status: "waiting_for_browser",
      revision: input.revision,
      browserClaimId: null,
    },
    {
      $set: {
        browserClaimId: input.claimId,
        browserClaimProposalId: input.proposalId,
        updatedAt: new Date(),
      },
    },
  );

  return result.modifiedCount === 1;
}

export async function acknowledgeAvoBrowserAction(input: {
  owner: AvoTaskOwner;
  id: string;
  revision: number;
  claimId: string;
  proposalId: string;
  finished: boolean;
  event: AvoTaskEvent;
}) {
  const result = await (
    await tasks()
  ).updateOne(
    {
      _id: input.id,
      ...input.owner,
      status: "waiting_for_browser",
      revision: input.revision,
      browserClaimId: input.claimId,
      browserClaimProposalId: input.proposalId,
      browserAppliedIds: { $ne: input.proposalId },
    },
    {
      $set: {
        status: input.finished ? "completed" : "waiting_for_browser",
        browserClaimId: null,
        browserClaimProposalId: null,
        updatedAt: new Date(),
      },
      $inc: { revision: 1 },
      $addToSet: { browserAppliedIds: input.proposalId },
      $push: { events: input.event },
    },
  );

  if (result.modifiedCount === 1) {
    void publishAvoTaskUpdate(input.owner, {
      taskId: input.id,
      event: input.event,
      status: input.finished ? "completed" : "waiting_for_browser",
      revision: input.revision + 1,
    });
  }

  return result.modifiedCount === 1;
}

export async function dismissAvoBrowserAction(input: {
  owner: AvoTaskOwner;
  id: string;
  revision: number;
  proposalId: string;
  finished: boolean;
  event: AvoTaskEvent;
}) {
  const result = await (
    await tasks()
  ).updateOne(
    {
      _id: input.id,
      ...input.owner,
      status: "waiting_for_browser",
      revision: input.revision,
      browserClaimId: null,
      browserAppliedIds: { $ne: input.proposalId },
    },
    {
      $set: {
        status: input.finished ? "completed" : "waiting_for_browser",
        updatedAt: new Date(),
      },
      $inc: { revision: 1 },
      $addToSet: { browserAppliedIds: input.proposalId },
      $push: { events: input.event },
    },
  );

  if (result.modifiedCount === 1) {
    void publishAvoTaskUpdate(input.owner, {
      taskId: input.id,
      event: input.event,
      status: input.finished ? "completed" : "waiting_for_browser",
      revision: input.revision + 1,
    });
  }

  return result.modifiedCount === 1;
}

/** Compare-and-set prevents duplicate answers and browser acknowledgements. */
export async function transitionAvoTask(input: {
  owner: AvoTaskOwner;
  id: string;
  revision: number;
  from: AvoTaskStatus;
  to: AvoTaskStatus;
  event: AvoTaskEvent;
  continuation?: unknown;
  userMessageId?: string;
  browserClaimId?: string;
  requireUnclaimed?: boolean;
  notificationMemberId?: string;
}): Promise<boolean> {
  if (!canTransitionAvoTask(input.from, input.to)) {
    throw new Error("Invalid Avo task transition");
  }

  const result = await (
    await tasks()
  ).updateOne(
    {
      _id: input.id,
      ...input.owner,
      revision: input.revision,
      status: input.from,
      ...(input.browserClaimId ? { browserClaimId: input.browserClaimId } : {}),
      ...(input.requireUnclaimed ? { browserClaimId: null } : {}),
      "events.id": { $ne: input.event.id },
    },
    {
      $set: {
        status: input.to,
        continuation: input.continuation ?? null,
        ...([
          "waiting_for_answer",
          "waiting_for_browser",
          "completed",
          "failed",
        ].includes(input.to) && input.event.type !== "browser_action_applied"
          ? { unseenEventId: input.event.id }
          : input.to === "running"
            ? { unseenEventId: null }
            : {}),
        ...(input.userMessageId ? { userMessageId: input.userMessageId } : {}),
        ...(input.to === "running"
          ? { executionId: null, startedAt: null }
          : {}),
        updatedAt: new Date(),
      },
      $inc: { revision: 1 },
      $push: {
        events: input.event,
        ...(input.notificationMemberId
          ? {
              pendingNotifications: {
                eventId: input.event.id,
                memberId: input.notificationMemberId,
              },
            }
          : {}),
      },
    },
  );

  if (result.modifiedCount === 1) {
    void publishAvoTaskUpdate(input.owner, {
      taskId: input.id,
      event: input.event,
      status: input.to,
      revision: input.revision + 1,
    });
  }

  return result.modifiedCount === 1;
}
