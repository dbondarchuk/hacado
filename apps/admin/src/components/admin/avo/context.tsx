"use client";

import type {
  AvoContext,
  AvoContextAttachment,
} from "@hacado/ai-avo/contracts";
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
import { useAvoStore } from "./store";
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
        setContextOverride(detail.context);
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
          ...(registration.runTurn
            ? {
                runTurn: (
                  input: Parameters<
                    NonNullable<AvoSurfaceBridgeRegistration["runTurn"]>
                  >[0],
                ) => {
                  const latest =
                    bridgeRegistrationsRef.current.get(registration.surface) ??
                    registration;

                  if (!latest.runTurn) {
                    return Promise.resolve({
                      status: "error" as const,
                      message: "Surface turn handler unavailable",
                    });
                  }

                  return latest.runTurn(input);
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
    let cancelled = false;

    void fetch("/api/avo/conversations")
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
      })
      .catch(() => undefined);

    return () => {
      cancelled = true;
    };
  }, [hydrate]);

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
