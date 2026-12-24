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
  taskId?: string;
  taskResultEventId?: string;
  uncertainProposalIds?: string[];
  role: "user" | "assistant";
  content: string;
  imageAnalysis?: string;
  requestError?: string;
  durationMs?: number;
  deliveryFailed?: boolean;
  deliveryPending?: boolean;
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

export async function getConversation(
  organizationId: string,
  userId: string,
  conversationId: string,
): Promise<ActiveAvoConversation | null> {
  if (!/^[a-zA-Z0-9-]{1,100}$/.test(conversationId)) return null;

  const redis = getRedisClient();
  const raw = await redis.get(
    `avo:conversation:${organizationId}:${userId}:${conversationId}`,
  );

  if (raw) {
    try {
      const conversation = JSON.parse(raw) as ActiveAvoConversation;
      if (
        conversation.id === conversationId &&
        Array.isArray(conversation.messages)
      ) {
        return conversation;
      }
    } catch {
      return null;
    }
  }

  const active = await getActiveConversation(organizationId, userId);
  return active?.id === conversationId ? active : null;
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
  if (!/^[a-zA-Z0-9-]{1,100}$/.test(conversation.id)) {
    throw new Error("Invalid conversation ID");
  }

  const active = await getActiveConversation(organizationId, userId);
  const previous =
    active?.id === conversation.id
      ? active
      : await getConversation(organizationId, userId, conversation.id);

  const messages = pruneAvoMedia(conversation.messages);

  const payload: ActiveAvoConversation = {
    ...conversation,
    messages,
    updatedAt: new Date().toISOString(),
  };

  try {
    const transaction = redis.multi();
    if (
      active &&
      active.id !== conversation.id &&
      /^[a-zA-Z0-9-]{1,100}$/.test(active.id)
    ) {
      transaction.set(
        `avo:conversation:${organizationId}:${userId}:${active.id}`,
        JSON.stringify(active),
      );
    }

    transaction.set(
      `avo:conversation:${organizationId}:${userId}`,
      JSON.stringify(payload),
    );

    transaction.set(
      `avo:conversation:${organizationId}:${userId}:${conversation.id}`,
      JSON.stringify(payload),
    );

    const results = await transaction.exec();
    if (!results || results.some(([error]) => error)) {
      throw new Error("Could not save Avo conversation");
    }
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
