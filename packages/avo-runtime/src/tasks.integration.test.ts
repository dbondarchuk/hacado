import { getRedisClient } from "@hacado/services/bullmq";
import { getDbClient, getDbConnection } from "@hacado/services/database";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { test } from "node:test";
import {
  acknowledgeAvoBrowserAction,
  appendAvoTaskEvent,
  claimAvoBrowserAction,
  claimAvoTask,
  clearAvoTaskNotification,
  countUnseenAvoTasks,
  createAvoTask,
  findAvoTaskForMessage,
  getAvoTask,
  markAvoTaskSeen,
  markAvoTasksSeen,
  transitionAvoTask,
} from "./tasks";

test(
  "task claims and answers are owner scoped and atomic",
  { skip: !process.env.AVO_TASK_INTEGRATION },
  async () => {
    const id = randomUUID();
    const conversationId = randomUUID();
    const userMessageId = randomUUID();
    const owner = { organizationId: randomUUID(), userId: randomUUID() };
    const now = new Date();
    const event = (type: string) => ({
      id: randomUUID(),
      type,
      data: null,
      createdAt: new Date(),
    });

    try {
      await createAvoTask({
        _id: id,
        ...owner,
        conversationId,
        userMessageId,
        status: "running",
        revision: 0,
        events: [],
        createdAt: now,
        updatedAt: now,
      });

      assert.equal(
        await getAvoTask({ ...owner, userId: randomUUID() }, id),
        null,
      );

      assert.equal(
        (await findAvoTaskForMessage(owner, conversationId, userMessageId))
          ?._id,
        id,
      );

      assert.equal(
        await findAvoTaskForMessage(
          { ...owner, userId: randomUUID() },
          conversationId,
          userMessageId,
        ),
        null,
      );

      const claims = await Promise.all(
        Array.from({ length: 8 }, () =>
          claimAvoTask({ owner, id, revision: 0, executionId: randomUUID() }),
        ),
      );

      assert.equal(claims.filter(Boolean).length, 1);
      const progress = event("progress");
      const writes = await Promise.all(
        Array.from({ length: 4 }, () =>
          appendAvoTaskEvent({ owner, id, event: progress }),
        ),
      );

      assert.equal(writes.filter(Boolean).length, 1);
      assert.equal(
        await transitionAvoTask({
          owner,
          id,
          revision: 0,
          from: "running",
          to: "waiting_for_answer",
          event: event("question"),
        }),
        true,
      );

      const answers = await Promise.all(
        Array.from({ length: 8 }, () =>
          transitionAvoTask({
            owner,
            id,
            revision: 1,
            from: "waiting_for_answer",
            to: "running",
            event: event("answer"),
          }),
        ),
      );

      assert.equal(answers.filter(Boolean).length, 1);
      const task = await getAvoTask(owner, id);
      assert.equal(task?.revision, 2);
      assert.equal(task?.executionId, null);
      const result = event("result");
      assert.equal(
        await transitionAvoTask({
          owner,
          id,
          revision: 2,
          from: "running",
          to: "waiting_for_browser",
          event: result,
          notificationMemberId: "member-1",
        }),
        true,
      );

      assert.equal(await markAvoTaskSeen(owner, id, randomUUID()), false);
      assert.equal((await getAvoTask(owner, id))?.unseenEventId, result.id);
      assert.equal(await countUnseenAvoTasks(owner), 1);
      assert.equal(
        await countUnseenAvoTasks({ ...owner, userId: randomUUID() }),
        0,
      );

      assert.equal(
        await markAvoTaskSeen(
          { ...owner, userId: randomUUID() },
          id,
          result.id,
        ),
        false,
      );

      assert.equal(await countUnseenAvoTasks(owner), 1);
      assert.equal(
        (await getAvoTask(owner, id))?.pendingNotifications?.[0]?.eventId,
        result.id,
      );

      await clearAvoTaskNotification(
        { ...owner, userId: randomUUID() },
        id,
        result.id,
      );

      assert.equal(
        (await getAvoTask(owner, id))?.pendingNotifications?.length,
        1,
      );

      await clearAvoTaskNotification(owner, id, result.id);
      assert.equal(
        (await getAvoTask(owner, id))?.pendingNotifications?.length,
        0,
      );

      const proposalId = randomUUID();
      const browserClaims = await Promise.all(
        Array.from({ length: 8 }, () =>
          claimAvoBrowserAction({
            owner,
            id,
            revision: 3,
            claimId: randomUUID(),
            proposalId,
          }),
        ),
      );

      assert.equal(browserClaims.filter(Boolean).length, 1);
      const claimId = (await getAvoTask(owner, id))!.browserClaimId!;
      assert.equal(
        await acknowledgeAvoBrowserAction({
          owner,
          id,
          revision: 3,
          claimId,
          proposalId: randomUUID(),
          finished: true,
          event: event("browser_action_applied"),
        }),
        false,
      );

      assert.equal(
        await acknowledgeAvoBrowserAction({
          owner,
          id,
          revision: 3,
          claimId: randomUUID(),
          proposalId,
          finished: true,
          event: event("browser_action_applied"),
        }),
        false,
      );

      assert.equal(
        await acknowledgeAvoBrowserAction({
          owner,
          id,
          revision: 3,
          claimId,
          proposalId,
          finished: true,
          event: event("browser_action_applied"),
        }),
        true,
      );

      assert.equal(
        await acknowledgeAvoBrowserAction({
          owner,
          id,
          revision: 3,
          claimId,
          proposalId,
          finished: true,
          event: event("browser_action_applied"),
        }),
        false,
      );

      assert.equal(
        await markAvoTasksSeen({ ...owner, userId: randomUUID() }, [
          { id, eventId: result.id },
        ]),
        0,
      );

      assert.equal(
        await markAvoTasksSeen(owner, [{ id, eventId: randomUUID() }]),
        0,
      );

      assert.equal(
        await markAvoTasksSeen(owner, [
          { id, eventId: result.id },
          { id, eventId: result.id },
        ]),
        1,
      );

      assert.equal(
        await markAvoTasksSeen(owner, [{ id, eventId: result.id }]),
        0,
      );

      assert.equal(await countUnseenAvoTasks(owner), 0);
    } finally {
      await (await getDbConnection())
        .collection("avo_tasks")
        .deleteOne({ _id: id } as never);

      await (await getDbClient()).close();
      await getRedisClient().quit();
    }
  },
);
