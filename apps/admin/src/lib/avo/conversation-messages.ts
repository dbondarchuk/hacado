import { AVO_CONTEXT_MESSAGE_LIMIT } from "@hacado/ai-avo/context-window";
import { getLoggerFactory } from "@hacado/logger";
import type { StoredAvoMessage } from "./conversation-store";

export function pruneAvoMedia(
  messages: StoredAvoMessage[],
): StoredAvoMessage[] {
  const cutoff = Math.max(0, messages.length - AVO_CONTEXT_MESSAGE_LIMIT);
  return messages.map((message, index) =>
    index < cutoff && message.segments
      ? {
          ...message,
          imageAnalysis: undefined,
          segments: message.segments.filter(
            (segment) => segment.type !== "media",
          ),
        }
      : message,
  );
}

/** Replace a retried turn before pruning media, keeping its uploaded references. */
export function storeAvoTurn(
  messages: StoredAvoMessage[],
  userMessage: StoredAvoMessage,
  assistantMessage: StoredAvoMessage,
): StoredAvoMessage[] {
  const logger = getLoggerFactory("AvoConversationMessages", undefined, {
    requestId: assistantMessage.id,
  })("storeAvoTurn");

  const retryIndex = messages.findIndex(
    (message) => message.role === "user" && message.id === userMessage.id,
  );

  const prior = retryIndex < 0 ? messages : messages.slice(0, retryIndex);
  logger.debug(
    { retry: retryIndex >= 0, priorMessageCount: prior.length },
    "Storing Avo turn",
  );

  return [
    ...prior,
    {
      ...(retryIndex >= 0 ? messages[retryIndex] : undefined),
      ...userMessage,
      deliveryFailed: undefined,
      deliveryPending: undefined,
      requestError: undefined,
    },
    assistantMessage,
  ];
}
