"use client";

import type { AvoProgressPayload, AvoProposal } from "@hacado/ai-avo";
import type { AskUserRequest } from "@hacado/types/ai";
import type { AvoChatMessage } from "./types";

export type AvoChatStreamHandlers = {
  onImageAnalysis?: (analysis: string) => void;
  onProgress?: (payload: AvoProgressPayload) => void;
  onTextDelta?: (text: string) => void;
  onAskUser?: (askUser: AskUserRequest) => void;
  onProposal?: (proposal: AvoProposal) => void;
  onMedia?: (media: {
    kind: "screenshot";
    storageKey: string;
    url: string;
    labelKey: string;
    viewport: string;
  }) => void;
};

export async function persistAvoMessages(
  messages: AvoChatMessage[],
  conversationId?: string,
  requestId?: string,
) {
  const response = await fetch("/api/avo/conversations", {
    method: "PATCH",
    headers: {
      "Content-Type": "application/json",
      "x-avo-request-id":
        requestId ??
        [...messages].reverse().find((message) => message.role === "assistant")
          ?.id ??
        crypto.randomUUID(),
    },
    body: JSON.stringify({
      messages: messages.map((message) => ({
        ...message,
        segments: message.segments?.flatMap(
          (segment): NonNullable<AvoChatMessage["segments"]> => {
            if (segment.type !== "media") return [segment];

            const items = segment.items.filter(
              (item) =>
                !item.url.startsWith("blob:") &&
                !item.storageKey.startsWith("pending-"),
            );

            return items.length ? [{ ...segment, items }] : [];
          },
        ),
      })),
      conversationId,
    }),
  });

  if (!response.ok) {
    throw new Error("Failed to save Avo conversation");
  }

  return response.json() as Promise<{ conversationId: string }>;
}
