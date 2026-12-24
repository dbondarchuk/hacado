import { getRedisClient } from "@hacado/services/bullmq";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { test } from "node:test";
import {
  getAvoPresence,
  hasVisibleAvoDashboard,
  refreshAvoPresence,
  updateAvoPresence,
} from "./presence";

test(
  "visible tabs are tracked independently and expire",
  { skip: !process.env.AVO_TASK_INTEGRATION },
  async () => {
    const owner = { organizationId: randomUUID(), userId: randomUUID() };
    const redis = getRedisClient();
    const key = `avo:presence:${owner.organizationId}:${owner.userId}`;
    try {
      assert.equal(await hasVisibleAvoDashboard(owner), false);
      await Promise.all([
        updateAvoPresence(owner, "tab-one", true),
        updateAvoPresence(owner, "tab-two", true),
      ]);

      await updateAvoPresence(owner, "tab-one", false);
      assert.equal(await hasVisibleAvoDashboard(owner), true);
      await redis.zadd(key, Date.now() - 1, "tab-two");
      assert.equal(await hasVisibleAvoDashboard(owner), false);
      await updateAvoPresence(owner, "tab-one", true);
      assert.equal(await hasVisibleAvoDashboard(owner), true);
      await updateAvoPresence(owner, "tab-one", true, true);
      const oldExpiry = await redis.zscore(key, "tab-one");
      await redis.zadd(key, Date.now() + 1000, "tab-one");
      await refreshAvoPresence(owner, "tab-one");
      assert.ok(
        Number(await redis.zscore(key, "tab-one")) >= Number(oldExpiry),
      );

      assert.deepEqual(await getAvoPresence(owner), {
        dashboardVisible: true,
        avoOpen: true,
        visibleAvoOpen: true,
      });

      await updateAvoPresence(owner, "tab-one", false, true);
      await redis.zadd(`${key}:open`, Date.now() + 1000, "tab-one");
      await refreshAvoPresence(owner, "tab-one");
      assert.deepEqual(await getAvoPresence(owner), {
        dashboardVisible: false,
        avoOpen: true,
        visibleAvoOpen: false,
      });

      assert.ok(
        Number(await redis.zscore(`${key}:open`, "tab-one")) >
          Date.now() + 1000,
      );

      await updateAvoPresence(owner, "tab-one", false, false);
      await refreshAvoPresence(owner, "tab-one");
      assert.deepEqual(await getAvoPresence(owner), {
        dashboardVisible: false,
        avoOpen: false,
        visibleAvoOpen: false,
      });

      await assert.rejects(updateAvoPresence(owner, "bad:tab", true));
    } finally {
      await redis.del(key, `${key}:open`, `${key}:visible-open`);
      await redis.quit();
    }
  },
);
