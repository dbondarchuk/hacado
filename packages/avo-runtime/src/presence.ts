import { getRedisClient } from "@hacado/services/bullmq";
import type { AvoTaskOwner } from "./tasks";

const PRESENCE_TTL_MS = 45_000;

function presenceKey(owner: AvoTaskOwner) {
  return `avo:presence:${owner.organizationId}:${owner.userId}`;
}

function openAvoKey(owner: AvoTaskOwner) {
  return `${presenceKey(owner)}:open`;
}

function visibleOpenAvoKey(owner: AvoTaskOwner) {
  return `${presenceKey(owner)}:visible-open`;
}

export async function updateAvoPresence(
  owner: AvoTaskOwner,
  tabId: string,
  visible: boolean,
  avoOpen = false,
): Promise<void> {
  if (!/^[a-zA-Z0-9-]{1,100}$/.test(tabId)) {
    throw new Error("Invalid tab ID");
  }

  const redis = getRedisClient();
  const key = presenceKey(owner);
  const openKey = openAvoKey(owner);
  const visibleOpenKey = visibleOpenAvoKey(owner);
  const now = Date.now();
  const transaction = redis
    .multi()
    .zremrangebyscore(key, "-inf", now)
    .zremrangebyscore(openKey, "-inf", now)
    .zremrangebyscore(visibleOpenKey, "-inf", now);

  if (visible) {
    transaction.zadd(key, now + PRESENCE_TTL_MS, tabId);
    transaction.pexpire(key, PRESENCE_TTL_MS * 2);
  } else {
    transaction.zrem(key, tabId);
  }

  if (avoOpen) {
    transaction.zadd(openKey, now + PRESENCE_TTL_MS, tabId);
    transaction.pexpire(openKey, PRESENCE_TTL_MS * 2);
  } else {
    transaction.zrem(openKey, tabId);
  }

  if (visible && avoOpen) {
    transaction.zadd(visibleOpenKey, now + PRESENCE_TTL_MS, tabId);
    transaction.pexpire(visibleOpenKey, PRESENCE_TTL_MS * 2);
  } else {
    transaction.zrem(visibleOpenKey, tabId);
  }

  await transaction.exec();
}

/** Renew only the visibility and sidebar state the browser last reported. */
export async function refreshAvoPresence(owner: AvoTaskOwner, tabId: string) {
  const now = Date.now();
  await getRedisClient().eval(
    `local visible = redis.call('zscore', KEYS[1], ARGV[1])
     if visible and tonumber(visible) > tonumber(ARGV[2]) then
       redis.call('zadd', KEYS[1], ARGV[3], ARGV[1])
       redis.call('pexpire', KEYS[1], ARGV[4])
     end
     local open = redis.call('zscore', KEYS[2], ARGV[1])
     if open and tonumber(open) > tonumber(ARGV[2]) then
       redis.call('zadd', KEYS[2], ARGV[3], ARGV[1])
       redis.call('pexpire', KEYS[2], ARGV[4])
     end
     local visibleOpen = redis.call('zscore', KEYS[3], ARGV[1])
     if visibleOpen and tonumber(visibleOpen) > tonumber(ARGV[2]) then
       redis.call('zadd', KEYS[3], ARGV[3], ARGV[1])
       redis.call('pexpire', KEYS[3], ARGV[4])
     end`,
    3,
    presenceKey(owner),
    openAvoKey(owner),
    visibleOpenAvoKey(owner),
    tabId,
    now,
    now + PRESENCE_TTL_MS,
    PRESENCE_TTL_MS * 2,
  );
}

export async function getAvoPresence(owner: AvoTaskOwner) {
  const now = Date.now() + 1;
  const results = await getRedisClient()
    .multi()
    .zcount(presenceKey(owner), now, "+inf")
    .zcount(openAvoKey(owner), now, "+inf")
    .zcount(visibleOpenAvoKey(owner), now, "+inf")
    .exec();

  if (!results || results.some(([error]) => error)) {
    throw new Error("Could not read Avo presence");
  }

  return {
    dashboardVisible: Number(results[0]?.[1]) > 0,
    avoOpen: Number(results[1]?.[1]) > 0,
    visibleAvoOpen: Number(results[2]?.[1]) > 0,
  };
}

export async function hasVisibleAvoDashboard(owner: AvoTaskOwner) {
  return (
    (await getRedisClient().zcount(
      presenceKey(owner),
      Date.now() + 1,
      "+inf",
    )) > 0
  );
}
