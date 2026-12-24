"use client";

import type {
  AvoSurfaceTurnInput,
  AvoSurfaceTurnResult,
} from "@/components/admin/avo/types";
import type {
  BuilderDocumentSettings,
  BuilderKind,
  DocumentProposal,
} from "@hacado/ai-builder-core/client";
import { create } from "zustand";
import type { BuilderAIApplyError } from "./apply-error";
import type { AttachedBlock, BuilderAIChatMessage } from "./types";

const MAX_HISTORY_MESSAGES = 12;

function mediaKeys(messages: BuilderAIChatMessage[]): Set<string> {
  return new Set(
    messages.flatMap((message) =>
      (message.segments ?? []).flatMap((segment) =>
        segment.type === "media"
          ? segment.items
              .map((item) => item.storageKey)
              .filter((key) =>
                /^private\/avo-inspections\/[a-f\d-]+\.png$/i.test(key),
              )
          : [],
      ),
    ),
  );
}

function releaseMedia(keys: string[], requestId: string): void {
  for (let index = 0; index < keys.length; index += 100) {
    void fetch("/api/avo/inspection-assets", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-avo-request-id": requestId,
      },
      body: JSON.stringify({ keys: keys.slice(index, index + 100) }),
      keepalive: true,
    }).catch(() => undefined);
  }
}

function pruneMedia(messages: BuilderAIChatMessage[]): BuilderAIChatMessage[] {
  const cutoff = Math.max(0, messages.length - MAX_HISTORY_MESSAGES);
  return messages.map((message, index) =>
    index < cutoff && message.segments
      ? {
          ...message,
          segments: message.segments.filter(
            (segment) => segment.type !== "media",
          ),
        }
      : message,
  );
}

function releaseRemovedMedia(
  previous: BuilderAIChatMessage[],
  next: BuilderAIChatMessage[],
): void {
  const retained = mediaKeys(next);
  for (const message of previous) {
    const removed = [...mediaKeys([message])].filter(
      (key) => !retained.has(key),
    );

    if (removed.length) releaseMedia(removed, message.id);
  }
}

export type BuilderSurfaceRunTurn = (
  input: AvoSurfaceTurnInput,
) => Promise<AvoSurfaceTurnResult>;

export type BuilderAIConfig = {
  builder: BuilderKind;
  documentId?: string;
  apps?: Array<{ appId: string; appName: string }>;
  documentSettings?: BuilderDocumentSettings;
};

type OpenPanelFn = () => void;

export type ApplyDocumentSettingsOptions = {
  /** Stop title→slug auto-generation (AI proposed its own slug). */
  preserveSlug?: boolean;
};

type ApplyDocumentSettingsFn = (
  patch: Partial<BuilderDocumentSettings>,
  options?: ApplyDocumentSettingsOptions,
) => void;

type FocusBlockFn = (blockId: string) => void;

type BuilderAIStore = {
  config: BuilderAIConfig | null;
  loading: boolean;
  progressSteps: string[];
  messages: BuilderAIChatMessage[];
  draft: string;
  attachedBlock: AttachedBlock | null;
  conversationId?: string;
  applyError: BuilderAIApplyError | null;
  openPanelFn: OpenPanelFn | null;
  applyDocumentSettingsFn: ApplyDocumentSettingsFn | null;
  /** Synced from the block editor host; null for settings-only hosts. */
  selectedBlockId: string | null;
  selectedBlockType: string | null;
  focusBlockFn: FocusBlockFn | null;
  /** Avo surface-local turn (builder AI + apply). */
  surfaceRunTurn: BuilderSurfaceRunTurn | null;
  surfaceBrowserAction:
    | ((action: Record<string, unknown>, apply: boolean) => Promise<void>)
    | null;
  registerSurfaceBrowserAction: (
    fn: (action: Record<string, unknown>, apply: boolean) => Promise<void>,
  ) => () => void;
  setConfig: (config: BuilderAIConfig) => void;
  registerSurfaceRunTurn: (fn: BuilderSurfaceRunTurn) => () => void;
  setLoading: (loading: boolean) => void;
  setProgressSteps: (steps: string[]) => void;
  setMessages: (
    updater:
      | BuilderAIChatMessage[]
      | ((current: BuilderAIChatMessage[]) => BuilderAIChatMessage[]),
  ) => void;
  setDraft: (draft: string) => void;
  setAttachedBlock: (block: AttachedBlock | null) => void;
  setConversationId: (id: string | undefined) => void;
  setApplyError: (error: BuilderAIApplyError | null) => void;
  clearApplyError: () => void;
  setEditorSelection: (selection: {
    selectedBlockId: string | null;
    selectedBlockType: string | null;
  }) => void;
  registerFocusBlock: (fn: FocusBlockFn) => () => void;
  focusBlock: (blockId: string) => void;
  registerOpenPanel: (fn: OpenPanelFn) => () => void;
  openPanel: () => void;
  registerApplyDocumentSettings: (fn: ApplyDocumentSettingsFn) => () => void;
  applyDocumentSettings: (
    patch: Partial<BuilderDocumentSettings>,
    options?: ApplyDocumentSettingsOptions,
  ) => void;
  resetConversation: () => void;
  appendMessage: (message: BuilderAIChatMessage) => void;
  updateMessage: (
    messageId: string,
    patch: Partial<BuilderAIChatMessage>,
  ) => void;
  discardProposal: (messageId: string) => void;
};

export const useBuilderAIStore = create<BuilderAIStore>((set, get) => ({
  config: null,
  loading: false,
  progressSteps: [],
  messages: [],
  draft: "",
  attachedBlock: null,
  conversationId: undefined,
  applyError: null,
  openPanelFn: null,
  applyDocumentSettingsFn: null,
  selectedBlockId: null,
  selectedBlockType: null,
  focusBlockFn: null,
  surfaceRunTurn: null,
  surfaceBrowserAction: null,
  registerSurfaceBrowserAction: (fn) => {
    set({ surfaceBrowserAction: fn });
    return () => {
      if (get().surfaceBrowserAction === fn) {
        set({ surfaceBrowserAction: null });
      }
    };
  },
  setConfig: (config) => {
    const prev = get().config;
    const documentChanged =
      !prev ||
      prev.builder !== config.builder ||
      prev.documentId !== config.documentId;

    set({
      config,
      ...(documentChanged
        ? {
            messages: [],
            conversationId: undefined,
            draft: "",
            attachedBlock: null,
            applyError: null,
            progressSteps: [],
            loading: false,
          }
        : {}),
    });
  },
  setLoading: (loading) =>
    set((state) => ({
      loading,
      ...(!loading && state.loading
        ? {
            messages: state.messages.map((message, index) =>
              message.role === "assistant" &&
              index === state.messages.length - 1
                ? {
                    ...message,
                    durationMs:
                      message.durationMs ?? Date.now() - message.createdAt,
                  }
                : message,
            ),
          }
        : {}),
    })),
  setProgressSteps: (progressSteps) => set({ progressSteps }),
  setMessages: (updater) => {
    const previous = get().messages;
    const messages = pruneMedia(
      typeof updater === "function" ? updater(previous) : updater,
    );

    set({ messages });
    releaseRemovedMedia(previous, messages);
  },
  setDraft: (draft) => set({ draft }),
  setAttachedBlock: (attachedBlock) => set({ attachedBlock }),
  setConversationId: (conversationId) => set({ conversationId }),
  setApplyError: (applyError) => set({ applyError }),
  clearApplyError: () => set({ applyError: null }),
  setEditorSelection: (selection) =>
    set({
      selectedBlockId: selection.selectedBlockId,
      selectedBlockType: selection.selectedBlockType,
    }),
  registerFocusBlock: (fn) => {
    set({ focusBlockFn: fn });

    return () => {
      if (get().focusBlockFn === fn) {
        set({ focusBlockFn: null });
      }
    };
  },
  focusBlock: (blockId) => {
    get().focusBlockFn?.(blockId);
  },
  registerSurfaceRunTurn: (fn) => {
    set({ surfaceRunTurn: fn });

    return () => {
      if (get().surfaceRunTurn === fn) {
        set({ surfaceRunTurn: null });
      }
    };
  },
  registerOpenPanel: (fn) => {
    set({ openPanelFn: fn });

    return () => {
      if (get().openPanelFn === fn) {
        set({ openPanelFn: null });
      }
    };
  },
  openPanel: () => {
    get().openPanelFn?.();
  },
  registerApplyDocumentSettings: (fn) => {
    set({ applyDocumentSettingsFn: fn });

    return () => {
      if (get().applyDocumentSettingsFn === fn) {
        set({ applyDocumentSettingsFn: null });
      }
    };
  },
  applyDocumentSettings: (patch, options) => {
    get().applyDocumentSettingsFn?.(patch, options);
  },
  resetConversation: () => {
    releaseRemovedMedia(get().messages, []);
    set({
      messages: [],
      conversationId: undefined,
      draft: "",
      attachedBlock: null,
      applyError: null,
      progressSteps: [],
      loading: false,
    });
  },
  appendMessage: (message) =>
    set((state) => ({ messages: [...state.messages, message] })),
  updateMessage: (messageId, patch) =>
    set((state) => ({
      messages: state.messages.map((message) =>
        message.id === messageId ? { ...message, ...patch } : message,
      ),
    })),
  discardProposal: (messageId) =>
    set((state) => ({
      messages: state.messages.map((message) =>
        message.id === messageId
          ? {
              ...message,
              proposal: null,
              settingsProposal: null,
              pendingSlug: null,
            }
          : message,
      ),
    })),
}));

export type { DocumentProposal };
