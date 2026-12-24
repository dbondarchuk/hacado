"use client";

import type {
  AvoContext,
  AvoContextAttachment,
} from "@hacado/ai-avo/contracts";
import { resolveI18nLabel, useI18n } from "@hacado/i18n/client";
import type { AvoSurfaceBridgeRegistration } from "@hacado/ui-admin-kit/ai";
import {
  subscribeAvoSurfaceBridge,
  subscribeOpenAvo,
} from "@hacado/ui-admin-kit/ai";
import { useTimeZone } from "@hacado/ui/context";
import { usePathname } from "next/navigation";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
} from "react";
import { recoverAvoTask } from "./recover-task";
import { useAvoStore } from "./store";
import { createTaskOpenControllers } from "./task-open-controllers";
import {
  emitAvoTaskUpdate,
  subscribeAvoTaskUpdates,
  subscribeOpenAvoTask,
} from "./task-updates";
import { getPersistentAvoTask } from "./task-watch";
import {
  deriveContextFromPathname,
  type AvoChatMessage,
  type AvoSurfaceAdapter,
} from "./types";

type AvoContextValue = {
  open: boolean;
  setOpen: (open: boolean) => void;
  toggle: () => void;
  context: AvoContext;
  setContext: (context: AvoContext) => void;
  messages: AvoChatMessage[];
  setMessages: (
    updater:
      | AvoChatMessage[]
      | ((current: AvoChatMessage[]) => AvoChatMessage[]),
  ) => void;
  conversationId?: string;
  loading: boolean;
  setLoading: (loading: boolean) => void;
  draft: string;
  setDraft: (draft: string) => void;
  hydrate: (input: {
    conversationId?: string;
    messages: AvoChatMessage[];
  }) => void;
  seedPrompt: (
    prompt: string,
    options?: {
      autoSubmit?: boolean;
      attachment?: AvoContextAttachment | null;
    },
  ) => void;
  registerSurfaceAdapter: (adapter: AvoSurfaceAdapter) => () => void;
  attachment: AvoContextAttachment | null;
  setAttachment: (attachment: AvoContextAttachment | null) => void;
};

const AvoReactContext = createContext<AvoContextValue | null>(null);

function resolveAdapterContext(
  pathname: string,
  adapters: Map<string, AvoSurfaceAdapter>,
): AvoContext | null {
  if (!adapters.size) return null;

  const routeContext = deriveContextFromPathname(pathname);
  const match = adapters.get(routeContext.surface);

  if (match) {
    return match.getContext();
  }

  const first = adapters.values().next().value;
  return first ? first.getContext() : null;
}

export function AvoProvider({ children }: { children: React.ReactNode }) {
  const pathname = usePathname() ?? "/dashboard";
  const tAll = useI18n();
  const resolveProgress = useCallback(
    (payload: { label: string; labelKey?: string }) =>
      resolveI18nLabel(tAll, payload, "admin"),
    [tAll],
  );

  const resolveProgressRef = useRef(resolveProgress);
  resolveProgressRef.current = resolveProgress;
  useEffect(() => {
    let stopped = false;
    let running = false;
    let queued = false;
    const sync = async () => {
      if (running) {
        queued = true;
        return;
      }

      running = true;
      try {
        const response = await fetch("/api/avo/tasks", { cache: "no-store" });
        if (!response.ok || stopped) return;

        const payload = (await response.json()) as {
          unseenCount: number;
          tasks: Array<{
            _id: string;
            status: string;
            unseenEventId?: string | null;
          }>;
        };

        for (const task of payload.tasks) {
          if (task.status !== "running") {
            emitAvoTaskUpdate({ taskId: task._id, resync: true });
          }
        }

        const state = useAvoStore.getState();
        const visible = state.open && document.visibilityState === "visible";
        const unseen = new Set(
          payload.tasks
            .filter((task) => task.unseenEventId)
            .map((task) => `${task._id}:${task.unseenEventId}`),
        );

        const hasUnlistedUnseen = payload.unseenCount > unseen.size;
        const viewed =
          visible && payload.unseenCount > 0
            ? state.messages
                .filter(
                  (message) =>
                    message.taskId &&
                    message.taskResultEventId &&
                    (hasUnlistedUnseen ||
                      unseen.has(
                        `${message.taskId}:${message.taskResultEventId}`,
                      )),
                )
                .slice(-30)
            : [];

        let seen = 0;
        if (
          viewed.length &&
          useAvoStore.getState().open &&
          document.visibilityState === "visible"
        ) {
          const result = await fetch("/api/avo/tasks", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              operation: "seen_many",
              entries: viewed.map((message) => ({
                id: message.taskId,
                eventId: message.taskResultEventId,
              })),
            }),
          });

          if (result.ok) {
            seen = ((await result.json()) as { seen: number }).seen;
          }
        }

        if (!stopped) {
          useAvoStore
            .getState()
            .setUnseenCount(Math.max(0, payload.unseenCount - seen));
        }
      } catch {
        // The next update or reconnect retries the badge refresh.
      } finally {
        running = false;
        if (queued && !stopped) {
          queued = false;
          void sync();
        }
      }
    };

    void sync();
    const unsubscribe = subscribeAvoTaskUpdates(
      (update) => {
        if (
          update.refreshBadge ||
          update.seen ||
          (update.status && update.status !== "running")
        ) {
          void sync();
        }
      },
      () => void sync(),
    );

    const onVisibility = () => {
      if (document.visibilityState === "visible") void sync();
    };

    document.addEventListener("visibilitychange", onVisibility);
    const unsubscribeStore = useAvoStore.subscribe((state, previous) => {
      const lastResult = state.messages.at(-1)?.taskResultEventId;
      if (
        state.open &&
        (!previous.open ||
          lastResult !== previous.messages.at(-1)?.taskResultEventId)
      ) {
        void sync();
      }
    });

    return () => {
      stopped = true;
      unsubscribe();
      unsubscribeStore();
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, []);

  const open = useAvoStore((state) => state.open);
  const setOpen = useAvoStore((state) => state.setOpen);
  const toggle = useAvoStore((state) => state.toggle);
  const messages = useAvoStore((state) => state.messages);
  const setMessages = useAvoStore((state) => state.setMessages);
  const conversationId = useAvoStore((state) => state.conversationId);
  const loading = useAvoStore((state) => state.loading);
  const setLoading = useAvoStore((state) => state.setLoading);
  const draft = useAvoStore((state) => state.draft);
  const setDraft = useAvoStore((state) => state.setDraft);
  const contextOverride = useAvoStore((state) => state.context);
  const setContextOverride = useAvoStore((state) => state.setContext);
  const surfaceAdapters = useAvoStore((state) => state.surfaceAdapters);
  const hydrate = useAvoStore((state) => state.hydrate);
  const seedPrompt = useAvoStore((state) => state.seedPrompt);
  const attachment = useAvoStore((state) => state.attachment);
  const setAttachment = useAvoStore((state) => state.setAttachment);
  const registerSurfaceAdapter = useAvoStore(
    (state) => state.registerSurfaceAdapter,
  );

  const seedPromptStore = useAvoStore((state) => state.seedPrompt);
  const setOpenStore = useAvoStore((state) => state.setOpen);
  const setAttachmentStore = useAvoStore((state) => state.setAttachment);
  const bridgeCleanupsRef = useRef(new Map<string, () => void>());
  const bridgeRegistrationsRef = useRef(
    new Map<string, AvoSurfaceBridgeRegistration>(),
  );

  useEffect(() => {
    try {
      if (sessionStorage.getItem("avo-sidebar-open") === "true") {
        setOpenStore(true);
      }
    } catch {
      // Storage may be unavailable in private browsing.
    }
  }, [setOpenStore]);

  useEffect(() => {
    const unsubscribe = useAvoStore.subscribe((state, previous) => {
      if (state.open === previous.open) return;

      try {
        sessionStorage.setItem("avo-sidebar-open", String(state.open));
      } catch {
        // The conversation remains available from the server.
      }
    });

    return unsubscribe;
  }, []);

  useEffect(() => {
    const unsubOpen = subscribeOpenAvo((detail) => {
      if (detail.context) {
        setContextOverride({
          ...detail.context,
          actionId: detail.actionId ?? detail.context.actionId,
        });
      }

      if (detail.prompt?.trim()) {
        seedPromptStore(detail.prompt.trim(), {
          autoSubmit: detail.autoSubmit,
          attachment: detail.attachment,
        });
      } else {
        if (detail.attachment !== undefined) {
          setAttachmentStore(detail.attachment);
        }

        setOpenStore(true);
      }
    });

    const unsubBridge = subscribeAvoSurfaceBridge({
      onRegister: (registration) => {
        bridgeCleanupsRef.current.get(registration.surface)?.();
        bridgeRegistrationsRef.current.set(registration.surface, registration);

        const cleanup = registerSurfaceAdapter({
          surface: registration.surface,
          getContext: () => {
            const latest =
              bridgeRegistrationsRef.current.get(registration.surface) ??
              registration;

            return latest.getContext?.() ?? latest.context;
          },
          ...(registration.fillForm
            ? {
                fillForm: (
                  proposal: Parameters<
                    NonNullable<AvoSurfaceBridgeRegistration["fillForm"]>
                  >[0],
                ) => {
                  const latest =
                    bridgeRegistrationsRef.current.get(registration.surface) ??
                    registration;

                  if (!latest.fillForm) throw new Error("Form is unavailable");

                  return latest.fillForm(proposal);
                },
              }
            : {}),
          ...(registration.prepareBackgroundTurn
            ? {
                prepareBackgroundTurn: (input: {
                  message: string;
                  actionId?: string;
                  attachment?: AvoContextAttachment | null;
                }) => {
                  const latest =
                    bridgeRegistrationsRef.current.get(registration.surface) ??
                    registration;

                  if (!latest.prepareBackgroundTurn) {
                    throw new Error("Editor is unavailable");
                  }

                  return latest.prepareBackgroundTurn(input);
                },
              }
            : {}),
          ...(registration.browserAction
            ? {
                browserAction: (
                  action: Record<string, unknown>,
                  apply: boolean,
                ) => {
                  const latest =
                    bridgeRegistrationsRef.current.get(registration.surface) ??
                    registration;

                  if (!latest.browserAction) {
                    throw new Error("Editor is unavailable");
                  }

                  return latest.browserAction(action, apply);
                },
              }
            : {}),
          // Form editors use context.summary. Only builders pass getAttachable.
          ...(typeof registration.getAttachable === "function"
            ? {
                getAttachable: () => {
                  const latest =
                    bridgeRegistrationsRef.current.get(registration.surface) ??
                    registration;

                  return latest.getAttachable?.() ?? null;
                },
              }
            : {}),
        });

        bridgeCleanupsRef.current.set(registration.surface, cleanup);
      },
      onUnregister: (surface) => {
        bridgeCleanupsRef.current.get(surface)?.();
        bridgeCleanupsRef.current.delete(surface);
        bridgeRegistrationsRef.current.delete(surface);
      },
    });

    return () => {
      unsubOpen();
      unsubBridge();
      bridgeCleanupsRef.current.forEach((cleanup) => cleanup());
      bridgeCleanupsRef.current.clear();
      bridgeRegistrationsRef.current.clear();
    };
  }, [
    registerSurfaceAdapter,
    seedPromptStore,
    setAttachmentStore,
    setContextOverride,
    setOpenStore,
  ]);

  const timeZone = useTimeZone();
  const context = useMemo(() => {
    const base =
      contextOverride ??
      resolveAdapterContext(pathname, surfaceAdapters) ??
      deriveContextFromPathname(pathname);

    return {
      ...base,
      timeZone: base.timeZone?.trim() || timeZone || "UTC",
      nowIso: new Date().toISOString(),
    };
  }, [contextOverride, pathname, surfaceAdapters, timeZone]);

  useEffect(() => {
    const controllers = createTaskOpenControllers();
    const unsubscribe = subscribeOpenAvoTask((taskId) => {
      setOpenStore(true);
      const signal = controllers.nextRequest();
      void (async () => {
        const initial = useAvoStore.getState();
        // An active turn owns the current messages and will update them itself.
        if (initial.loading || initial.recoveryCompletion) return;

        const task = await getPersistentAvoTask(taskId, signal);
        const response = await fetch(
          `/api/avo/conversations?id=${encodeURIComponent(task.conversationId)}`,
          { signal, cache: "no-store" },
        );

        if (!response.ok) return;

        const payload = (await response.json()) as {
          conversationId?: string;
          messages?: AvoChatMessage[];
        };

        const current = useAvoStore.getState();
        if (
          signal.aborted ||
          !payload.conversationId ||
          current.loading ||
          current.recoveryCompletion ||
          current.conversationId !== initial.conversationId ||
          current.messages !== initial.messages
        ) {
          return;
        }

        hydrate({
          conversationId: payload.conversationId,
          messages: payload.messages ?? [],
        });

        const recoveryAbort = controllers.startRecovery();

        const recoveryCompletion = recoverAvoTask(
          payload.conversationId,
          recoveryAbort.signal,
          (progress) => resolveProgressRef.current(progress),
        )
          .catch(() => undefined)
          .finally(() => {
            if (
              useAvoStore.getState().recoveryCompletion === recoveryCompletion
            ) {
              useAvoStore.getState().setRecovery();
            }
          });

        useAvoStore.getState().setRecovery(recoveryAbort, recoveryCompletion);
      })().catch(() => undefined);
    });

    return () => {
      unsubscribe();
      controllers.dispose();
    };
  }, [hydrate, setOpenStore]);

  useEffect(() => {
    let cancelled = false;
    const controller = new AbortController();

    const linkedTask = new URLSearchParams(window.location.search).get(
      "avoTask",
    );

    const loadConversation = async () => {
      const task = linkedTask
        ? await getPersistentAvoTask(linkedTask, controller.signal).catch(
            () => null,
          )
        : null;

      const query = task
        ? `?id=${encodeURIComponent(task.conversationId)}`
        : "";

      if (task) setOpenStore(true);
      return fetch(`/api/avo/conversations${query}`, {
        signal: controller.signal,
      });
    };

    void loadConversation()
      .then(async (response) => {
        if (!response.ok) return null;

        return response.json() as Promise<{
          conversationId?: string;
          messages?: AvoChatMessage[];
        }>;
      })
      .then((payload) => {
        if (cancelled || !payload) return;

        const current = useAvoStore.getState();
        if (
          current.loading ||
          current.conversationId ||
          current.messages.length
        ) {
          return;
        }

        hydrate({
          conversationId: payload.conversationId,
          messages: payload.messages ?? [],
        });

        if (payload.conversationId) {
          const recoveryAbort = new AbortController();
          controller.signal.addEventListener(
            "abort",
            () => recoveryAbort.abort(),
            { once: true },
          );

          const recoveryCompletion = recoverAvoTask(
            payload.conversationId,
            recoveryAbort.signal,
            (progress) => resolveProgressRef.current(progress),
          )
            .catch(() => undefined)
            .finally(() => {
              if (
                useAvoStore.getState().recoveryCompletion === recoveryCompletion
              ) {
                useAvoStore.getState().setRecovery();
              }
            });

          useAvoStore.getState().setRecovery(recoveryAbort, recoveryCompletion);
        }
      })
      .catch(() => undefined)
      .finally(() => {
        if (!cancelled) useAvoStore.getState().setHistoryLoading(false);
      });

    return () => {
      cancelled = true;
      controller.abort();
    };
  }, [hydrate, setOpenStore]);

  const setContext = useCallback(
    (next: AvoContext) => {
      setContextOverride(next);
    },
    [setContextOverride],
  );

  const value = useMemo<AvoContextValue>(
    () => ({
      open,
      setOpen,
      toggle,
      context,
      setContext,
      messages,
      setMessages,
      conversationId,
      loading,
      setLoading,
      draft,
      setDraft,
      hydrate,
      seedPrompt,
      registerSurfaceAdapter,
      attachment,
      setAttachment,
    }),
    [
      attachment,
      context,
      conversationId,
      draft,
      hydrate,
      loading,
      messages,
      open,
      registerSurfaceAdapter,
      seedPrompt,
      setAttachment,
      setContext,
      setDraft,
      setLoading,
      setMessages,
      setOpen,
      toggle,
    ],
  );

  return (
    <AvoReactContext.Provider value={value}>
      {children}
    </AvoReactContext.Provider>
  );
}

export function useAvo() {
  const value = useContext(AvoReactContext);

  if (!value) {
    throw new Error("useAvo must be used within AvoProvider");
  }

  return value;
}
