import type { AvoProposal } from "@hacado/ai-avo";
import { getRedisClient } from "@hacado/services/bullmq";
import type { AskUserRequest } from "@hacado/types/ai";
import type { AiChatStreamSegment } from "@hacado/ui-admin-kit/ai";

const TTL_SECONDS = 30 * 24 * 60 * 60;

export type StoredAvoMessage = {
  id: string;
  role: "user" | "assistant";
  content: string;
  segments?: AiChatStreamSegment[];
  askUser?: AskUserRequest | null;
  askUserAnswered?: boolean;
  replyToQuestion?: string | null;
  proposals?: AvoProposal[];
  appliedProposalIds?: string[];
  proposalStatuses?: Record<string, "applied" | "dismissed" | "ignored">;
  createdAt: number;
};

export type ActiveAvoConversation = {
  id: string;
  messages: StoredAvoMessage[];
  updatedAt: string;
};

function conversationRedisKey(organizationId: string, userId: string) {
  return `avo:conversation:${organizationId}:${userId}`;
}

async function readRedisJson(
  key: string,
): Promise<ActiveAvoConversation | null> {
  const redis = getRedisClient();
  await redis.connect().catch(() => undefined);

  const raw = await redis.get(key);
  if (!raw) return null;

  try {
    const parsed = JSON.parse(raw) as ActiveAvoConversation;
    if (!parsed?.id || !Array.isArray(parsed.messages)) return null;

    return parsed;
  } catch {
    return null;
  }
}

export async function getActiveConversation(
  organizationId: string,
  userId: string,
): Promise<ActiveAvoConversation | null> {
  return readRedisJson(conversationRedisKey(organizationId, userId));
}

export async function saveActiveConversation(
  organizationId: string,
  userId: string,
  conversation: ActiveAvoConversation,
): Promise<void> {
  const redis = getRedisClient();
  await redis.connect().catch(() => undefined);

  const payload: ActiveAvoConversation = {
    ...conversation,
    updatedAt: new Date().toISOString(),
  };

  await redis.set(
    conversationRedisKey(organizationId, userId),
    JSON.stringify(payload),
    "EX",
    TTL_SECONDS,
  );
}
