"use client";

import {
  AVO_SSE_ASK_USER,
  AVO_SSE_DELTA,
  AVO_SSE_MEDIA,
  AVO_SSE_PROGRESS,
  AVO_SSE_PROPOSAL,
  type AvoChatResult,
  type AvoContext,
} from "@hacado/ai-avo";
import type { BuilderAIRequest } from "@hacado/ai-builder-core/client";
import type { AIToolStepEvent } from "@hacado/types/ai";
import {
  getPersistentAvoTask,
  watchAvoTask,
  type AvoTaskSnapshot,
} from "./task-watch";
import type { AvoChatMessage } from "./types";
import type { AvoChatStreamHandlers } from "./use-avo-chat";

export class PersistentAvoTaskError extends Error {
  constructor(
    readonly taskId: string,
    readonly taskResultEventId: string,
  ) {
    super("Avo request failed");
  }
}

function emit(
  event: AvoTaskSnapshot["events"][number],
  handlers?: AvoChatStreamHandlers & {
    onBuilderStep?: (step: AIToolStepEvent) => void;
  },
) {
  if (event.type === AVO_SSE_PROGRESS) handlers?.onProgress?.(event.data);
  else if (
    (event.type === AVO_SSE_DELTA || event.type === "text-delta") &&
    typeof event.data?.text === "string"
  ) {
    handlers?.onTextDelta?.(event.data.text);
  } else if (event.type === AVO_SSE_ASK_USER) handlers?.onAskUser?.(event.data);
  else if (event.type === "step") handlers?.onBuilderStep?.(event.data);
  else if (
    event.type === "avo.image-analysis" &&
    typeof event.data?.analysis === "string"
  ) {
    handlers?.onImageAnalysis?.(event.data.analysis);
  } else if (event.type === AVO_SSE_PROPOSAL && event.data?.proposal) {
    handlers?.onProposal?.(event.data.proposal);
  } else if (
    event.type === AVO_SSE_MEDIA &&
    event.data?.kind === "screenshot"
  ) {
    handlers?.onMedia?.(event.data);
  } else if (
    event.type === "media" &&
    event.data?.storageKey &&
    event.data?.url
  ) {
    handlers?.onMedia?.({
      kind: "screenshot",
      viewport: event.data.viewport ?? "desktop",
      ...event.data,
    });
  }
}

export async function runPersistentAvoChat(input: {
  message: string;
  requestId: string;
  userMessageId: string;
  context: AvoContext;
  messages?: AvoChatMessage[];
  conversationId?: string;
  actionId?: string;
  replyToQuestion?: string | null;
  imageKeys?: string[];
  signal?: AbortSignal;
  handlers?: AvoChatStreamHandlers & {
    onBuilderStep?: (step: AIToolStepEvent) => void;
  };
  builderRequest?: BuilderAIRequest & {
    apps?: Array<{ appId: string; appName: string }>;
  };
  backgroundTurn?: {
    kind: "app_editor";
    appId: string;
    surface: string;
    request: Record<string, unknown>;
    snapshot: Record<string, unknown>;
  };
}): Promise<
  AvoChatResult & {
    conversationId?: string;
    taskId: string;
    taskResultEventId: string;
  }
> {
  const previousQuestion = input.replyToQuestion
    ? [...(input.messages ?? [])]
        .reverse()
        .find(
          (message) =>
            message.askUser?.question === input.replyToQuestion &&
            message.taskId,
        )
    : undefined;

  const taskId = previousQuestion?.taskId ?? input.requestId;
  let seen = new Set<string>();
  let revision: number | undefined;
  const cancel = () => {
    void fetch("/api/avo/tasks", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: taskId, operation: "cancel" }),
      keepalive: true,
    }).catch(() => undefined);
  };

  input.signal?.addEventListener("abort", cancel, { once: true });
  try {
    if (input.signal?.aborted) {
      cancel();
      input.signal.throwIfAborted();
    }

    if (previousQuestion) {
      const previous = await getPersistentAvoTask(taskId, input.signal);
      revision = previous.revision;
      const answerIndex = previous.events.findIndex(
        (event) =>
          event.type === "answer" &&
          event.id === input.userMessageId &&
          event.data === input.message.trim(),
      );

      seen = new Set(
        (answerIndex >= 0
          ? previous.events.slice(0, answerIndex + 1)
          : previous.events
        ).map((event) => event.id),
      );
    }

    const history = (input.messages ?? [])
      .filter((message) => !message.deliveryFailed && !message.requestError)
      .map(({ role, content }) => ({ role, content }));

    const response = await fetch("/api/avo/tasks", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(
        previousQuestion
          ? {
              operation: "answer",
              id: taskId,
              revision,
              eventId: input.userMessageId,
              message: input.message,
              imageKeys: input.imageKeys,
            }
          : input.backgroundTurn
            ? {
                operation: "start_editor",
                id: taskId,
                userMessageId: input.userMessageId,
                conversationId: input.conversationId,
                editorRequest: input.backgroundTurn,
                imageKeys: input.imageKeys,
              }
            : input.builderRequest
              ? {
                  operation: "start_builder",
                  id: taskId,
                  userMessageId: input.userMessageId,
                  conversationId: input.conversationId,
                  builderRequest: input.builderRequest,
                  imageKeys: input.imageKeys,
                }
              : {
                  operation: "start",
                  id: taskId,
                  message: input.message,
                  userMessageId: input.userMessageId,
                  context: input.context,
                  history,
                  conversationId: input.conversationId,
                  actionId: input.actionId,
                  replyToQuestion: input.replyToQuestion,
                  imageKeys: input.imageKeys,
                },
      ),
      signal: input.signal,
    });

    if (!response.ok) {
      const payload = await response.json().catch(() => ({}));
      throw new Error(payload.code || payload.error || "Avo request failed");
    }

    let completed:
      | (AvoChatResult & {
          conversationId: string;
          taskId: string;
          taskResultEventId: string;
        })
      | undefined;

    await watchAvoTask({
      id: taskId,
      signal: input.signal,
      onSnapshot: (task) => {
        let result: AvoChatResult | undefined;
        let resultId = "";
        for (const event of task.events) {
          if (seen.has(event.id)) continue;

          seen.add(event.id);
          if (event.type === "result") {
            result = event.data as AvoChatResult;
            resultId = event.id;
          } else emit(event, input.handlers);
        }

        if (result) {
          completed = {
            ...result,
            taskId,
            taskResultEventId: resultId,
            conversationId: task.conversationId,
          };

          return true;
        }

        if (task.status === "failed" || task.status === "cancelled") {
          const failure = [...task.events]
            .reverse()
            .find((event) => event.type === "error");

          throw new PersistentAvoTaskError(taskId, failure?.id ?? "");
        }

        return false;
      },
    });

    if (!completed) throw new Error("Avo request failed");

    return completed;
  } finally {
    input.signal?.removeEventListener("abort", cancel);
  }
}
