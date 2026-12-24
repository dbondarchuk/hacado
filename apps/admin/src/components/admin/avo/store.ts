"use client";

import type {
  AvoContext,
  AvoContextAttachment,
} from "@hacado/ai-avo/contracts";
import { create } from "zustand";
import type {
  AvoChatMessage,
  AvoSurfaceAdapter,
  PendingAvoProposal,
} from "./types";

type SeedPromptOptions = {
  autoSubmit?: boolean;
  attachment?: AvoContextAttachment | null;
};

type AvoStore = {
  open: boolean;
  messages: AvoChatMessage[];
  conversationId?: string;
  loading: boolean;
  historyLoading: boolean;
  unseenCount: number;
  recoveredTaskId?: string;
  recoveryAbort?: AbortController;
  recoveryCompletion?: Promise<void>;
  draft: string;
  context: AvoContext | null;
  surfaceAdapters: Map<string, AvoSurfaceAdapter>;
  pendingProposals: PendingAvoProposal[];
  progressSteps: string[];
  attachment: AvoContextAttachment | null;
  pendingAutoSubmit: boolean;
  setOpen: (open: boolean) => void;
  toggle: () => void;
  setContext: (context: AvoContext) => void;
  registerSurfaceAdapter: (adapter: AvoSurfaceAdapter) => () => void;
  unregisterSurfaceAdapter: (surface: string) => void;
  setMessages: (
    updater:
      | AvoChatMessage[]
      | ((current: AvoChatMessage[]) => AvoChatMessage[]),
  ) => void;
  setConversationId: (id: string | undefined) => void;
  setLoading: (loading: boolean) => void;
  setHistoryLoading: (loading: boolean) => void;
  setUnseenCount: (count: number) => void;
  setRecoveredTaskId: (id: string | undefined) => void;
  setRecovery: (abort?: AbortController, completion?: Promise<void>) => void;
  setDraft: (draft: string) => void;
  setProgressSteps: (steps: string[]) => void;
  setAttachment: (attachment: AvoContextAttachment | null) => void;
  clearPendingAutoSubmit: () => void;
  hydrate: (input: {
    conversationId?: string;
    messages: AvoChatMessage[];
  }) => void;
  seedPrompt: (prompt: string, options?: SeedPromptOptions) => void;
  setPendingProposals: (proposals: PendingAvoProposal[]) => void;
  appendMessage: (message: AvoChatMessage) => void;
  updateMessage: (messageId: string, patch: Partial<AvoChatMessage>) => void;
};

export const useAvoStore = create<AvoStore>((set, get) => ({
  open: false,
  messages: [],
  conversationId: undefined,
  loading: false,
  historyLoading: true,
  unseenCount: 0,
  recoveredTaskId: undefined,
  recoveryAbort: undefined,
  recoveryCompletion: undefined,
  draft: "",
  context: null,
  surfaceAdapters: new Map(),
  pendingProposals: [],
  progressSteps: [],
  attachment: null,
  pendingAutoSubmit: false,
  setOpen: (open) => set({ open }),
  toggle: () => set({ open: !get().open }),
  setContext: (context) => set({ context }),
  registerSurfaceAdapter: (adapter) => {
    set((state) => {
      const surfaceAdapters = new Map(state.surfaceAdapters);
      surfaceAdapters.set(adapter.surface, adapter);

      return { surfaceAdapters };
    });

    return () => {
      get().unregisterSurfaceAdapter(adapter.surface);
    };
  },
  unregisterSurfaceAdapter: (surface) => {
    set((state) => {
      const surfaceAdapters = new Map(state.surfaceAdapters);
      surfaceAdapters.delete(surface);

      return { surfaceAdapters };
    });
  },
  setMessages: (updater) => {
    set({
      messages:
        typeof updater === "function" ? updater(get().messages) : updater,
    });
  },
  setConversationId: (conversationId) => set({ conversationId }),
  setLoading: (loading) => set({ loading }),
  setHistoryLoading: (historyLoading) => set({ historyLoading }),
  setUnseenCount: (unseenCount) => set({ unseenCount }),
  setRecoveredTaskId: (recoveredTaskId) => set({ recoveredTaskId }),
  setRecovery: (recoveryAbort, recoveryCompletion) =>
    set({ recoveryAbort, recoveryCompletion }),
  setDraft: (draft) => set({ draft }),
  setProgressSteps: (progressSteps) => set({ progressSteps }),
  setAttachment: (attachment) => set({ attachment }),
  clearPendingAutoSubmit: () => set({ pendingAutoSubmit: false }),
  hydrate: ({ conversationId, messages }) => set({ conversationId, messages }),
  seedPrompt: (prompt, options) => {
    set({
      draft: prompt,
      open: true,
      pendingAutoSubmit: Boolean(options?.autoSubmit && prompt.trim()),
      ...(options && "attachment" in options
        ? { attachment: options.attachment ?? null }
        : {}),
    });
  },
  setPendingProposals: (pendingProposals) => set({ pendingProposals }),
  appendMessage: (message) =>
    set((state) => ({ messages: [...state.messages, message] })),
  updateMessage: (messageId, patch) =>
    set((state) => ({
      messages: state.messages.map((message) =>
        message.id === messageId ? { ...message, ...patch } : message,
      ),
    })),
}));
