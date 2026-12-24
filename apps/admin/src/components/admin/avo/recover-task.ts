"use client";

import {
  AVO_SSE_DELTA,
  AVO_SSE_MEDIA,
  AVO_SSE_PROGRESS,
  type AvoChatResult,
} from "@hacado/ai-avo";
import { playAvoNotificationSound } from "./notification-sound";
import { useAvoStore } from "./store";
import { emitAvoTaskUpdate } from "./task-updates";
import { watchAvoTask } from "./task-watch";
import {
  appendAvoProgressStep,
  appendAvoTextSegment,
  type AvoChatMessage,
} from "./types";
import { persistAvoMessages } from "./use-avo-chat";

function replaySegments(
  events: Array<{ type: string; data: any }>,
  resolveLabel?: (payload: { label: string; labelKey?: string }) => string,
): NonNullable<AvoChatMessage["segments"]> {
  let segments: NonNullable<AvoChatMessage["segments"]> = [];
  for (const event of events) {
    if (
      (event.type === AVO_SSE_DELTA || event.type === "text-delta") &&
      typeof event.data?.text === "string"
    ) {
      segments = appendAvoTextSegment(segments, event.data.text);
    } else if (
      (event.type === AVO_SSE_PROGRESS || event.type === "step") &&
      (event.data?.stepPhase === "start" || event.data?.phase === "start") &&
      (typeof event.data?.label === "string" ||
        typeof event.data?.labelKey === "string")
    ) {
      const payload = {
        label: event.data.label ?? "",
        labelKey: event.data.labelKey,
      };

      segments = appendAvoProgressStep(
        segments,
        resolveLabel?.(payload) ?? payload.label,
      );
    } else if (
      (event.type === AVO_SSE_MEDIA || event.type === "media") &&
      event.data?.storageKey &&
      event.data?.url &&
      event.data?.labelKey
    ) {
      segments.push({
        type: "media",
        items: [
          {
            storageKey: event.data.storageKey,
            url: event.data.url,
            labelKey: event.data.labelKey,
            viewport: event.data.viewport,
          },
        ],
      });
    }
  }

  return segments;
}

/** Restore an in-flight task after the tab that started it disappears. */
export async function recoverAvoTask(
  conversationId: string,
  signal: AbortSignal,
  resolveLabel?: (payload: { label: string; labelKey?: string }) => string,
) {
  let state = useAvoStore.getState();
  const pending = [...state.messages]
    .reverse()
    .find(
      (message) =>
        message.role === "user" &&
        (message.deliveryPending || message.deliveryFailed),
    );

  if (!pending || state.loading || state.conversationId !== conversationId) {
    return;
  }

  const params = new URLSearchParams({
    conversationId,
    userMessageId: pending.id,
  });

  const response = await fetch(`/api/avo/tasks?${params}`, {
    signal,
    cache: "no-store",
  });

  if (!response.ok) return;

  const { task } = (await response.json()) as {
    task: {
      _id: string;
      conversationId: string;
      userMessageId?: string;
      status: string;
    } | null;
  };

  state = useAvoStore.getState();

  if (
    !pending ||
    state.loading ||
    state.conversationId !== conversationId ||
    !state.messages.some(
      (message) =>
        message.id === pending.id &&
        (message.deliveryPending || message.deliveryFailed),
    )
  ) {
    return;
  }

  if (!task) {
    state.setMessages((messages) =>
      messages.map((message) =>
        message.id === pending.id && message.deliveryPending
          ? { ...message, deliveryPending: undefined, deliveryFailed: true }
          : message,
      ),
    );

    return;
  }

  if (task.status !== "failed") {
    state.setMessages((messages) =>
      messages.map((message) =>
        message.id === pending.id
          ? { ...message, deliveryFailed: undefined }
          : message,
      ),
    );
  }

  state.setLoading(true);
  state.setRecoveredTaskId(task._id);
  const releaseRecovery = () => {
    const latest = useAvoStore.getState();
    if (
      latest.conversationId === conversationId &&
      latest.recoveredTaskId === task._id
    ) {
      latest.setRecoveredTaskId(undefined);
      latest.setLoading(false);
    }
  };

  let liveId: string | undefined;
  try {
    await watchAvoTask({
      id: task._id,
      signal,
      onSnapshot: async (current) => {
        let latest = useAvoStore.getState();
        if (latest.conversationId !== conversationId) return true;

        let lastAnswer = -1;
        for (let index = current.events.length - 1; index >= 0; index -= 1) {
          if (current.events[index]?.type === "answer") {
            lastAnswer = index;
            break;
          }
        }

        const turnEvents = current.events.slice(lastAnswer + 1);
        const segments = replaySegments(turnEvents, resolveLabel);
        const imageAnalysis = [...turnEvents]
          .reverse()
          .find((event) => event.type === "avo.image-analysis")?.data?.analysis;

        if (typeof imageAnalysis === "string") {
          latest.setMessages((messages) =>
            messages.map((message) =>
              message.id === pending.id
                ? { ...message, imageAnalysis }
                : message,
            ),
          );

          latest = useAvoStore.getState();
        }

        if (current.status === "running") {
          const text = turnEvents
            .filter(
              (event) =>
                event.type === AVO_SSE_DELTA || event.type === "text-delta",
            )
            .map((event) =>
              typeof event.data?.text === "string" ? event.data.text : "",
            )
            .join("");

          const id = `${task._id}-${current.revision}`;
          liveId = id;
          latest.setMessages((messages) => [
            ...messages.filter((message) => message.id !== id),
            {
              id,
              taskId: task._id,
              role: "assistant",
              content: text,
              segments,
              createdAt: Date.now(),
            },
          ]);
        } else {
          emitAvoTaskUpdate({ taskId: task._id, refreshBadge: true });
          if (current.status === "failed") {
            const failure = [...turnEvents]
              .reverse()
              .find((event) => event.type === "error");

            latest.setMessages((messages) =>
              messages.map((message) =>
                message.id === pending.id
                  ? {
                      ...message,
                      deliveryPending: undefined,
                      deliveryFailed: true,
                    }
                  : message,
              ),
            );

            latest = useAvoStore.getState();

            if (failure) {
              const messages = latest.messages.filter(
                (message) =>
                  message.id !== liveId &&
                  message.id !== `${task._id}-${current.revision - 1}` &&
                  message.id !== failure.id &&
                  message.taskResultEventId !== failure.id,
              );

              messages.push({
                id: failure.id,
                taskId: task._id,
                taskResultEventId: failure.id,
                role: "assistant",
                content: "",
                requestError: "unknown",
                createdAt: Date.now(),
              });

              latest.setMessages(messages);
              releaseRecovery();
              await persistAvoMessages(messages, conversationId).catch(
                () => undefined,
              );
            } else {
              releaseRecovery();
              await persistAvoMessages(latest.messages, conversationId).catch(
                () => undefined,
              );
            }

            return true;
          }

          if (current.status === "cancelled") {
            latest.setMessages((messages) =>
              messages.map((message) =>
                message.id === pending.id
                  ? {
                      ...message,
                      deliveryPending: undefined,
                      deliveryFailed: undefined,
                    }
                  : message,
              ),
            );

            releaseRecovery();

            await persistAvoMessages(
              useAvoStore.getState().messages,
              conversationId,
            ).catch(() => undefined);

            return true;
          }

          const resultEvent = [...turnEvents]
            .reverse()
            .find((event) => event.type === "result");

          const result = resultEvent?.data as AvoChatResult | undefined;
          if (
            result &&
            (current.status === "completed" ||
              current.status === "waiting_for_answer" ||
              current.status === "waiting_for_browser")
          ) {
            playAvoNotificationSound({
              taskId: task._id,
              status: current.status,
              event: {
                id: resultEvent!.id,
                type: "result",
                data: null,
                createdAt: new Date(),
              },
            });

            const content =
              result.status === "waiting_for_user"
                ? (result.text ?? result.askUser.question)
                : result.text;

            const messages = latest.messages
              .filter(
                (message) =>
                  message.id !== liveId &&
                  message.id !== `${task._id}-${current.revision - 1}` &&
                  message.id !== resultEvent!.id &&
                  message.taskResultEventId !== resultEvent!.id,
              )
              .map((message) =>
                message.id === pending.id
                  ? {
                      ...message,
                      deliveryFailed: undefined,
                      deliveryPending: undefined,
                    }
                  : message,
              );

            messages.push({
              id: resultEvent!.id,
              taskId: task._id,
              taskResultEventId: resultEvent!.id,
              role: "assistant",
              content,
              segments,
              askUser:
                result.status === "waiting_for_user"
                  ? result.askUser
                  : undefined,
              proposals:
                result.status === "completed" ||
                result.status === "waiting_for_user"
                  ? result.proposals
                  : undefined,
              createdAt: Date.now(),
            });

            latest.setMessages(messages);
            releaseRecovery();
            await persistAvoMessages(messages, conversationId).catch(
              () => undefined,
            );
          }

          return true;
        }

        return false;
      },
    });
  } finally {
    releaseRecovery();
  }
}
