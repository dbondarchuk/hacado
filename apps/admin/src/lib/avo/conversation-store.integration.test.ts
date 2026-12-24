import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { test } from "node:test";

test(
  "legacy conversations remain readable when a new conversation becomes active",
  { skip: !process.env.AVO_TASK_INTEGRATION },
  async () => {
    const { getRedisClient } = await import("@hacado/services/bullmq");
    const { getActiveConversation, getConversation, saveActiveConversation } =
      await import("./conversation-store");

    const organizationId = randomUUID();
    const userId = randomUUID();
    const legacyId = randomUUID();
    const nextId = randomUUID();
    const redis = getRedisClient();
    const base = `avo:conversation:${organizationId}:${userId}`;
    const legacy = {
      id: legacyId,
      messages: [
        {
          id: randomUUID(),
          role: "user",
          content: "Existing conversation",
          createdAt: Date.now(),
        },
      ],
      updatedAt: new Date().toISOString(),
    };

    try {
      await redis.set(base, JSON.stringify(legacy));
      assert.equal(
        (await getConversation(organizationId, userId, legacyId))?.messages[0]
          ?.content,
        "Existing conversation",
      );

      await saveActiveConversation(organizationId, userId, {
        id: nextId,
        messages: [],
        updatedAt: new Date().toISOString(),
      });

      assert.equal(
        (await getActiveConversation(organizationId, userId))?.id,
        nextId,
      );

      assert.equal(
        (await getConversation(organizationId, userId, legacyId))?.id,
        legacyId,
      );

      assert.equal(
        await getConversation(organizationId, randomUUID(), legacyId),
        null,
      );
    } finally {
      await redis.del(base, `${base}:${legacyId}`, `${base}:${nextId}`);
      await redis.quit();
    }
  },
);
