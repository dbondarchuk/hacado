import type { AvoProposal } from "@hacado/ai-avo/contracts";
import { getLoggerFactory } from "@hacado/logger";
import { getRedisClient } from "@hacado/services/bullmq";
import { ServicesContainer } from "@hacado/services/container";
import type { AskUserRequest } from "@hacado/types/ai";
import type { AiChatStreamSegment } from "@hacado/ui-admin-kit/ai";
import { pruneAvoMedia } from "./conversation-messages";

function mediaKeys(messages: StoredAvoMessage[]): Set<string> {
  const keys = new Set<string>();
  for (const message of messages) {
    for (const segment of message.segments ?? []) {
      if (segment.type !== "media") continue;

      for (const item of segment.items) {
        if (
          /^private\/avo-inspections\/[a-f\d-]+\.png$/i.test(item.storageKey)
        ) {
          keys.add(item.storageKey);
        }
      }
    }
  }

  return keys;
}

export type StoredAvoMessage = {
  id: string;
  role: "user" | "assistant";
  content: string;
  imageAnalysis?: string;
  requestError?: string;
  durationMs?: number;
  deliveryFailed?: boolean;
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

export async function getActiveConversation(
  organizationId: string,
  userId: string,
): Promise<ActiveAvoConversation | null> {
  const logger = getLoggerFactory(
    "AvoConversationStore",
    organizationId,
  )("getActiveConversation");

  const redis = getRedisClient();
  await redis.connect().catch(() => undefined);

  const raw = await redis.get(`avo:conversation:${organizationId}:${userId}`);
  if (!raw) return null;

  try {
    const parsed = JSON.parse(raw) as ActiveAvoConversation;
    if (!parsed?.id || !Array.isArray(parsed.messages)) {
      logger.warn({ userId }, "Invalid saved Avo conversation");
      return null;
    }

    return parsed;
  } catch (error) {
    logger.warn(
      { err: error, userId },
      "Could not parse saved Avo conversation",
    );

    return null;
  }
}

export async function saveActiveConversation(
  organizationId: string,
  userId: string,
  conversation: ActiveAvoConversation,
): Promise<void> {
  const logger = getLoggerFactory(
    "AvoConversationStore",
    organizationId,
  )("saveActiveConversation");

  logger.debug(
    {
      conversationId: conversation.id,
      messageCount: conversation.messages.length,
    },
    "Saving Avo conversation",
  );

  const redis = getRedisClient();
  await redis.connect().catch(() => undefined);
  const previous = await getActiveConversation(organizationId, userId);
  const messages = pruneAvoMedia(conversation.messages);

  const payload: ActiveAvoConversation = {
    ...conversation,
    messages,
    updatedAt: new Date().toISOString(),
  };

  try {
    await redis.set(
      `avo:conversation:${organizationId}:${userId}`,
      JSON.stringify(payload),
    );
  } catch (error) {
    logger.error(
      { err: error, conversationId: conversation.id },
      "Failed to save Avo conversation",
    );

    throw error;
  }

  logger.debug(
    { conversationId: conversation.id, messageCount: messages.length },
    "Saved Avo conversation",
  );

  const retained = mediaKeys(messages);
  for (const key of mediaKeys(previous?.messages ?? [])) {
    if (retained.has(key)) continue;

    try {
      const owner = await redis.get(`avo:image-owner:${organizationId}:${key}`);

      if (owner && owner !== userId) continue;

      await ServicesContainer(organizationId).assetsStorage.deleteFile(key);
      await redis.del(`avo:image-owner:${organizationId}:${key}`);
      logger.debug({ storageKey: key }, "Removed media outside Avo context");
    } catch (error) {
      logger.error({ storageKey: key, error }, "Failed to remove Avo media");
    }
  }
}
