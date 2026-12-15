"use client";

import {
  AVO_SSE_ASK_USER,
  AVO_SSE_DELTA,
  AVO_SSE_MEDIA,
  AVO_SSE_PROGRESS,
  AVO_SSE_PROPOSAL,
  type AvoChatResult,
  type AvoContext,
  type AvoProgressPayload,
  type AvoProposal,
} from "@hacado/ai-avo";
import type { AskUserRequest } from "@hacado/types/ai";
import type { AvoChatMessage } from "./types";

function parseSseChunk(buffer: string): {
  events: Array<{ event: string; data: string }>;
  rest: string;
} {
  const events: Array<{ event: string; data: string }> = [];
  const parts = buffer.split("\n\n");
  const rest = parts.pop() ?? "";

  for (const part of parts) {
    if (!part.trim()) continue;

    let event = "message";
    const dataLines: string[] = [];

    for (const line of part.split("\n")) {
      if (line.startsWith("event:")) {
        event = line.slice(6).trim();
      } else if (line.startsWith("data:")) {
        dataLines.push(line.slice(5).trim());
      }
    }

    if (dataLines.length) {
      events.push({ event, data: dataLines.join("\n") });
    }
  }

  return { events, rest };
}

export type AvoChatStreamHandlers = {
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

export async function runAvoChat(input: {
  message: string;
  requestId: string;
  userMessageId: string;
  context: AvoContext;
  messages?: AvoChatMessage[];
  conversationId?: string;
  actionId?: string;
  replyToQuestion?: string | null;
  signal?: AbortSignal;
  handlers?: AvoChatStreamHandlers;
}): Promise<AvoChatResult & { conversationId?: string }> {
  const history = (input.messages ?? [])
    .filter((message) => !message.deliveryFailed && !message.requestError)
    .map((message) => ({
      role: message.role,
      content: message.content,
    }));

  const response = await fetch("/api/avo/chat", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Accept: "text/event-stream",
      "x-avo-request-id": input.requestId,
    },
    body: JSON.stringify({
      message: input.message,
      userMessageId: input.userMessageId,
      context: input.context,
      history,
      conversationId: input.conversationId,
      actionId: input.actionId,
      replyToQuestion: input.replyToQuestion,
    }),
    signal: input.signal,
  });

  if (!response.ok) {
    const payload = await response.json().catch(() => ({}));
    throw new Error(
      typeof payload.code === "string"
        ? payload.code
        : typeof payload.error === "string"
          ? payload.error
          : "Avo request failed",
    );
  }

  if (!response.body) {
    throw new Error("Avo request failed");
  }

  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";
  let result: (AvoChatResult & { conversationId?: string }) | null = null;
  let streamError: { message: string; code?: string } | null = null;

  while (true) {
    const { done, value } = await reader.read();

    if (done) break;

    buffer += decoder.decode(value, { stream: true });
    const parsed = parseSseChunk(buffer);
    buffer = parsed.rest;

    for (const frame of parsed.events) {
      let data: unknown;

      try {
        data = JSON.parse(frame.data);
      } catch {
        continue;
      }

      if (frame.event === AVO_SSE_PROGRESS) {
        input.handlers?.onProgress?.(data as AvoProgressPayload);
      } else if (frame.event === AVO_SSE_DELTA) {
        const text =
          data && typeof data === "object" && "text" in data
            ? String((data as { text: unknown }).text ?? "")
            : "";

        if (text) input.handlers?.onTextDelta?.(text);
      } else if (frame.event === AVO_SSE_ASK_USER) {
        input.handlers?.onAskUser?.(data as AskUserRequest);
      } else if (frame.event === AVO_SSE_PROPOSAL) {
        const proposal =
          data && typeof data === "object" && "proposal" in data
            ? (data as { proposal: AvoProposal }).proposal
            : null;

        if (proposal) input.handlers?.onProposal?.(proposal);
      } else if (frame.event === AVO_SSE_MEDIA) {
        const media = data as {
          kind?: string;
          storageKey?: string;
          url?: string;
          labelKey?: string;
          viewport?: string;
        };

        if (
          media.kind === "screenshot" &&
          media.storageKey &&
          media.url &&
          media.labelKey
        ) {
          input.handlers?.onMedia?.(
            media as {
              kind: "screenshot";
              storageKey: string;
              url: string;
              labelKey: string;
              viewport: string;
            },
          );
        }
      } else if (frame.event === "result") {
        result = data as AvoChatResult & { conversationId?: string };
      } else if (frame.event === "error") {
        streamError = data as { message: string; code?: string };
      }
    }
  }

  if (streamError) {
    throw new Error(
      streamError.code || streamError.message || "Avo request failed",
    );
  }

  if (!result) {
    throw new Error("Avo request failed");
  }

  return result;
}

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
