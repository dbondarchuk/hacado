"use client";

import { openBuilderAvo } from "@/components/admin/avo/open-avo";
import {
  PersistentAvoTaskError,
  runPersistentAvoChat,
} from "@/components/admin/avo/persistent-chat";
import type {
  AvoSurfaceTurnInput,
  AvoSurfaceTurnResult,
} from "@/components/admin/avo/types";
import {
  applyDocumentProposal,
  computeDocumentRevision,
  type BuilderDocumentSettings,
  type DocumentProposal,
  type DocumentSettingsProposal,
} from "@hacado/ai-builder-core/client";
import {
  beginDocumentApply,
  clearDocumentApply,
  commitDocumentApply,
  subscribeDocumentApplyFailures,
  useDispatchAction,
  useDocument,
  useEditorArgs,
  useEditorStateStore,
  useSelectedBlockId,
  useSelectedBlockType,
  useSetSelectedBlockId,
} from "@hacado/builder/editor";
import { resolveI18nLabel, useI18n } from "@hacado/i18n/client";
import { useCallback, useEffect } from "react";
import { useStore } from "zustand";
import type { BuilderAIApplyError } from "./apply-error";
import { builderActionMatches } from "./browser-action";
import { useBuilderAIStore, type BuilderAIConfig } from "./store";
import { type AttachedBlock, type BuilderAIChatMessage } from "./types";

type Translate = {
  (key: string): string;
  (key: string, values: Record<string, unknown>): string;
};

type QuickActionOptions = {
  /** When false, do not attach the selected block (document-level actions). */
  attachSelection?: boolean;
};

type BuilderAIActions = {
  runQuickAction: (
    label: string,
    actionId: string,
    options?: QuickActionOptions,
  ) => Promise<void>;
  openCustomInPanel: () => void;
  applyProposal: (proposal: DocumentProposal, messageId?: string) => void;
  attachSelectedBlock: () => void;
  clearAttachedBlock: () => void;
};

function isAbortError(error: unknown): boolean {
  return (
    (error instanceof DOMException && error.name === "AbortError") ||
    (error instanceof Error && error.name === "AbortError")
  );
}

const actionsBridge: { current: BuilderAIActions | null } = { current: null };

export function registerBuilderAIActions(actions: BuilderAIActions | null) {
  actionsBridge.current = actions;
}

function formatApplyFailureReason(
  result: {
    reason: string;
    issues?: string[];
  },
  t: Translate,
): BuilderAIApplyError {
  if (result.reason === "stale_revision") {
    return {
      message: t("ai.applyFailed"),
      details: t("ai.staleDocument"),
    };
  }

  if (result.reason === "invalid_operations") {
    return {
      message: t("ai.applyFailed"),
      details: (result.issues ?? [t("ai.noValidOperations")]).join("\n"),
    };
  }

  return {
    message: t("ai.applyFailed"),
    details: result.reason,
  };
}

function toApplyError(error: unknown, t: Translate): BuilderAIApplyError {
  if (error instanceof Error) {
    return {
      message: t("ai.applyFailed"),
      details: [error.name, error.message, error.stack]
        .filter(Boolean)
        .join("\n"),
    };
  }

  return {
    message: t("ai.applyFailed"),
    details: String(error),
  };
}

function createId() {
  return (
    globalThis.crypto?.randomUUID?.() ??
    `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`
  );
}

const MAX_HISTORY_MESSAGES = 12;

function toConversationHistory(
  messages: BuilderAIChatMessage[],
): Array<{ role: "user" | "assistant"; content: string }> {
  return messages
    .filter((message) => message.content.trim().length > 0)
    .slice(-MAX_HISTORY_MESSAGES)
    .map((message) => {
      if (message.role === "user" && message.attachedBlock) {
        return {
          role: "user" as const,
          content: `[Attached block: ${message.attachedBlock.label} · ${message.attachedBlock.id}]\n${message.content}`,
        };
      }

      return {
        role: message.role,
        content: message.content,
      };
    });
}

function ensureConversationId(): string {
  const existing = useBuilderAIStore.getState().conversationId;

  if (existing) return existing;

  const next =
    typeof crypto !== "undefined" && "randomUUID" in crypto
      ? crypto.randomUUID()
      : createId();

  useBuilderAIStore.getState().setConversationId(next);
  return next;
}

/** Always-mounted runtime: owns chat actions and open-panel bridge. */
export function BuilderAIRuntime(props: BuilderAIConfig) {
  const document = useDocument();
  const editorArgs = useEditorArgs();
  const selectedBlockId = useSelectedBlockId();
  const selectedBlockType = useSelectedBlockType();
  const setSelectedBlockId = useSetSelectedBlockId();
  const dispatch = useDispatchAction();
  const editorStore = useEditorStateStore();
  const t = useI18n("builder");
  const tAll = useI18n();
  const setConfig = useBuilderAIStore((s) => s.setConfig);
  const registerOpenPanel = useBuilderAIStore((s) => s.registerOpenPanel);
  const registerSurfaceRunTurn = useBuilderAIStore(
    (s) => s.registerSurfaceRunTurn,
  );

  const setMessages = useBuilderAIStore((s) => s.setMessages);
  const setAttachedBlock = useBuilderAIStore((s) => s.setAttachedBlock);
  const setConversationId = useBuilderAIStore((s) => s.setConversationId);
  const setApplyError = useBuilderAIStore((s) => s.setApplyError);

  useEffect(() => {
    setConfig({
      builder: props.builder,
      documentId: props.documentId,
      apps: props.apps,
      documentSettings: props.documentSettings,
    });
  }, [
    props.apps,
    props.builder,
    props.documentId,
    props.documentSettings,
    setConfig,
  ]);

  useEffect(() => {
    return registerOpenPanel(() => {
      const config = useBuilderAIStore.getState().config;
      const attached = useBuilderAIStore.getState().attachedBlock;

      if (!config) return;

      openBuilderAvo({
        builder: config.builder,
        documentId: config.documentId,
        attachment: attached
          ? {
              kind: "builder-block",
              id: attached.id,
              label: attached.label,
              data: { type: attached.type },
            }
          : null,
      });
    });
  }, [registerOpenPanel]);

  const resolveBlockLabel = useCallback(
    (blockId: string): AttachedBlock => {
      const state = editorStore.getState();
      const entry = state.indexes[blockId];

      if (!entry) {
        return { id: blockId, type: "Unknown", label: blockId };
      }

      const type = entry.block.type;
      const displayName = state.blocks[type]?.displayName;
      let label = type;

      if (typeof displayName === "string") {
        label = tAll.has(displayName as any)
          ? String(tAll(displayName as any))
          : displayName;
      }

      return { id: blockId, type, label };
    },
    [editorStore, tAll],
  );

  const attachBlockById = useCallback(
    (blockId: string | null | undefined) => {
      if (!blockId) {
        setAttachedBlock(null);
        return;
      }

      setAttachedBlock(resolveBlockLabel(blockId));
    },
    [resolveBlockLabel, setAttachedBlock],
  );

  useEffect(() => {
    return subscribeDocumentApplyFailures((failure) => {
      setApplyError({
        message: failure.message,
        details: failure.details,
      });

      setMessages((current) => {
        const next = [...current];

        for (let i = next.length - 1; i >= 0; i -= 1) {
          if (next[i]?.role === "assistant") {
            next[i] = {
              ...next[i]!,
              applyError: {
                message: failure.message,
                details: failure.details,
              },
            };

            break;
          }
        }

        return next;
      });
    });
  }, [setApplyError, setMessages]);

  const resolveToolStepLabel = useCallback(
    (step: { label: string; labelKey?: string }) =>
      resolveI18nLabel(tAll, step, "admin"),
    [tAll],
  );

  const applyProposalSafely = useCallback(
    (nextProposal: DocumentProposal) => {
      // Prefer live store document over the render-closure snapshot so apply
      // matches what the canvas is actually showing after async chat.
      const liveDocument = editorStore.getState().document ?? document;

      if (!liveDocument) {
        setApplyError({
          message: t("ai.applyFailed"),
          details: t("ai.documentNotReady"),
        });

        return { ok: false as const, reason: "empty" as const };
      }

      setApplyError(null);
      beginDocumentApply(liveDocument);

      try {
        const result = applyDocumentProposal({
          document: liveDocument,
          expectedRevision: nextProposal.documentRevision,
          operations: nextProposal.operations,
          dispatch,
        });

        if (!result.ok) {
          clearDocumentApply();
          setApplyError(formatApplyFailureReason(result, t));
          return result;
        }

        requestAnimationFrame(() => {
          requestAnimationFrame(() => {
            commitDocumentApply();
          });
        });

        return result;
      } catch (err) {
        clearDocumentApply();
        setApplyError(toApplyError(err, t));
        return { ok: false as const, reason: "empty" as const };
      }
    },
    [dispatch, document, editorStore, setApplyError, t],
  );

  const applySettingsProposalSafely = useCallback(
    (next: DocumentSettingsProposal) => {
      const config = useBuilderAIStore.getState().config;
      const currentSlug = config?.documentSettings?.slug;
      const isNewDocument = !config?.documentId;

      const { slug, ...rest } = next.settings;
      const immediate: Partial<BuilderDocumentSettings> = { ...rest };
      const proposedSlug =
        typeof slug === "string" && slug.trim() ? slug.trim() : null;

      const slugChanged = Boolean(proposedSlug) && proposedSlug !== currentSlug;

      // New pages: apply AI slug immediately (locked against title auto-gen).
      // Existing pages: keep slug pending confirmation so links aren't broken.
      if (isNewDocument && slugChanged && proposedSlug) {
        immediate.slug = proposedSlug;
      }

      if (Object.keys(immediate).length || slugChanged) {
        useBuilderAIStore.getState().applyDocumentSettings(immediate, {
          preserveSlug: slugChanged,
        });
      }

      return {
        applied: immediate,
        pendingSlug: !isNewDocument && slugChanged ? proposedSlug : null,
      };
    },
    [],
  );

  const surfaceRunTurn = useCallback(
    async (input: AvoSurfaceTurnInput): Promise<AvoSurfaceTurnResult> => {
      const liveDocument = editorStore.getState().document ?? document;

      if (!liveDocument) {
        return {
          status: "error",
          message: t("ai.documentNotReady"),
        };
      }

      const trimmed = input.message.trim();

      if (!trimmed) {
        return { status: "error", message: t("ai.requestFailed") };
      }

      const attachment = input.attachment;
      const selectedBlockIds =
        attachment?.kind === "builder-block" && attachment.id
          ? [attachment.id]
          : [];

      const selectedBlockType =
        attachment?.data &&
        typeof attachment.data === "object" &&
        typeof (attachment.data as { type?: unknown }).type === "string"
          ? (attachment.data as { type: string }).type
          : null;

      const attachedBlock: AttachedBlock | null = selectedBlockIds[0]
        ? {
            id: selectedBlockIds[0],
            type: selectedBlockType || "Unknown",
            label: attachment?.label || selectedBlockIds[0],
          }
        : null;

      if (attachedBlock) {
        setAttachedBlock(attachedBlock);
      }

      const priorHistory = toConversationHistory(
        useBuilderAIStore.getState().messages,
      );

      const conversationId = ensureConversationId();

      setMessages((current) => [
        ...current.map((message) => {
          if (
            message.role === "assistant" &&
            message.askUser &&
            !message.askUserAnswered
          ) {
            return { ...message, askUserAnswered: true };
          }

          return message;
        }),
        {
          id: createId(),
          role: "user",
          content: trimmed,
          attachedBlock,
          createdAt: Date.now(),
        },
      ]);

      try {
        const documentRevision = computeDocumentRevision(liveDocument);

        const response = await runPersistentAvoChat({
          requestId: input.requestId ?? crypto.randomUUID(),
          userMessageId: input.userMessageId ?? crypto.randomUUID(),
          conversationId: input.conversationId,
          message: trimmed,
          messages: input.messages,
          replyToQuestion: input.replyToQuestion,
          imageKeys: input.imageKeys,
          context: {
            route: "",
            surface: props.builder,
            mode: props.documentId ? "edit" : "create",
          },
          signal: input.signal,
          handlers: {
            onTextDelta: input.onTextDelta,
            onMedia: input.onMedia,
            onImageAnalysis: input.onImageAnalysis,
            onBuilderStep: (step) => {
              if (step.phase === "start") {
                input.onProgress?.(resolveToolStepLabel(step));
              }
            },
          },
          builderRequest: {
            builder: props.builder,
            document: liveDocument,
            documentRevision,
            documentId: props.documentId,
            conversationId,
            actionId: input.actionId,
            message: trimmed,
            messages: priorHistory,
            apps: props.apps,
            args: editorArgs,
            documentSettings:
              useBuilderAIStore.getState().config?.documentSettings,
            selection: {
              builder: props.builder,
              documentId: props.documentId,
              documentRevision,
              selectionType: selectedBlockIds.length ? "block" : "document",
              selectedBlockIds,
              selectedBlockTypes: selectedBlockType ? [selectedBlockType] : [],
              selectedSlot: null,
            },
          },
        });

        if (response.status === "waiting_for_user") return response;

        return { ...response, status: "completed", text: response.text };
      } catch (err) {
        if (err instanceof PersistentAvoTaskError) throw err;
        if (isAbortError(err) || input.signal?.aborted) {
          return { status: "error", message: "Aborted" };
        }

        return {
          status: "error",
          message: err instanceof Error ? err.message : t("ai.requestFailed"),
        };
      }
    },
    [
      applyProposalSafely,
      applySettingsProposalSafely,
      document,
      editorArgs,
      editorStore,
      props.apps,
      props.builder,
      props.documentId,
      resolveToolStepLabel,
      setAttachedBlock,
      setConversationId,
      setMessages,
      t,
    ],
  );

  useEffect(() => {
    return registerSurfaceRunTurn(surfaceRunTurn);
  }, [registerSurfaceRunTurn, surfaceRunTurn]);

  useEffect(
    () =>
      useBuilderAIStore
        .getState()
        .registerSurfaceBrowserAction(async (action, apply) => {
          const config = useBuilderAIStore.getState().config;
          const liveDocument = editorStore.getState().document ?? document;
          if (
            !liveDocument ||
            !builderActionMatches(action, {
              builder: props.builder,
              documentId: props.documentId,
              documentRevision: computeDocumentRevision(liveDocument),
              documentSettings: config?.documentSettings,
            })
          ) {
            throw new Error(
              "The builder or its contents changed. Restore the original document before applying.",
            );
          }

          if (!apply) return;

          if (action.proposal) {
            const applied = applyProposalSafely(
              action.proposal as DocumentProposal,
            );

            if (!applied.ok) {
              throw new Error("Unable to apply the proposed document changes.");
            }
          }

          if (action.settingsProposal) {
            const { pendingSlug } = applySettingsProposalSafely(
              action.settingsProposal as DocumentSettingsProposal,
            );

            if (pendingSlug) {
              useBuilderAIStore
                .getState()
                .applyDocumentSettings(
                  { slug: pendingSlug },
                  { preserveSlug: true },
                );
            }
          }
        }),
    [
      editorStore,
      document,
      props.builder,
      props.documentId,
      applyProposalSafely,
      applySettingsProposalSafely,
    ],
  );

  const runQuickAction = useCallback(
    async (label: string, actionId: string, options?: QuickActionOptions) => {
      const attachSelection = options?.attachSelection !== false;
      const attachment =
        attachSelection && selectedBlockId
          ? resolveBlockLabel(selectedBlockId)
          : null;

      if (attachment) {
        setAttachedBlock(attachment);
      } else if (!attachSelection) {
        setAttachedBlock(null);
      }

      const config = useBuilderAIStore.getState().config;

      if (!config) return;

      openBuilderAvo({
        builder: config.builder,
        documentId: config.documentId,
        prompt: label,
        actionId,
        autoSubmit: true,
        attachment: attachment
          ? {
              kind: "builder-block",
              id: attachment.id,
              label: attachment.label,
              data: { type: attachment.type },
            }
          : null,
      });
    },
    [resolveBlockLabel, selectedBlockId, setAttachedBlock],
  );

  const openCustomInPanel = useCallback(() => {
    if (selectedBlockId) {
      attachBlockById(selectedBlockId);
    }

    const config = useBuilderAIStore.getState().config;
    const attached = selectedBlockId
      ? resolveBlockLabel(selectedBlockId)
      : useBuilderAIStore.getState().attachedBlock;

    if (!config) return;

    openBuilderAvo({
      builder: config.builder,
      documentId: config.documentId,
      attachment: attached
        ? {
            kind: "builder-block",
            id: attached.id,
            label: attached.label,
            data: { type: attached.type },
          }
        : null,
    });
  }, [attachBlockById, resolveBlockLabel, selectedBlockId]);

  const setEditorSelection = useBuilderAIStore((s) => s.setEditorSelection);
  const registerFocusBlock = useBuilderAIStore((s) => s.registerFocusBlock);

  useEffect(() => {
    setEditorSelection({
      selectedBlockId: selectedBlockId ?? null,
      selectedBlockType: selectedBlockType ? String(selectedBlockType) : null,
    });
  }, [selectedBlockId, selectedBlockType, setEditorSelection]);

  useEffect(() => {
    return registerFocusBlock((blockId) => setSelectedBlockId(blockId));
  }, [registerFocusBlock, setSelectedBlockId]);

  useEffect(() => {
    registerBuilderAIActions({
      runQuickAction,
      openCustomInPanel,
      applyProposal: (proposal, messageId) => {
        const documentBeforeApply = document
          ? JSON.parse(JSON.stringify(document))
          : undefined;

        const applied = applyProposalSafely(proposal);

        if (!applied.ok || !messageId || !documentBeforeApply) return;

        setMessages((current) =>
          current.map((message) => {
            if (message.id === messageId) {
              return { ...message, documentBeforeApply, applyError: null };
            }

            if (message.documentBeforeApply) {
              return { ...message, documentBeforeApply: undefined };
            }

            return message;
          }),
        );
      },
      attachSelectedBlock: () => {
        attachBlockById(selectedBlockId);
      },
      clearAttachedBlock: () => {
        setAttachedBlock(null);
      },
    });

    return () => registerBuilderAIActions(null);
  }, [
    applyProposalSafely,
    attachBlockById,
    document,
    openCustomInPanel,
    runQuickAction,
    selectedBlockId,
    setAttachedBlock,
    setMessages,
  ]);

  return null;
}

/** Hook used by panel + toolbar menus. */
export function useBuilderAI() {
  const config = useBuilderAIStore((s) => s.config);
  const loading = useBuilderAIStore((s) => s.loading);
  const progressSteps = useBuilderAIStore((s) => s.progressSteps);
  const messages = useBuilderAIStore((s) => s.messages);
  const draft = useBuilderAIStore((s) => s.draft);
  const attachedBlock = useBuilderAIStore((s) => s.attachedBlock);
  const conversationId = useBuilderAIStore((s) => s.conversationId);
  const applyError = useBuilderAIStore((s) => s.applyError);
  const selectedBlockId = useBuilderAIStore((s) => s.selectedBlockId);
  const selectedBlockType = useBuilderAIStore((s) => s.selectedBlockType);
  const setDraft = useBuilderAIStore((s) => s.setDraft);
  const clearApplyError = useBuilderAIStore((s) => s.clearApplyError);
  const openPanel = useBuilderAIStore((s) => s.openPanel);
  const discardProposal = useBuilderAIStore((s) => s.discardProposal);
  const updateMessage = useBuilderAIStore((s) => s.updateMessage);
  const focusBlock = useBuilderAIStore((s) => s.focusBlock);
  const applyDocumentSettings = useBuilderAIStore(
    (s) => s.applyDocumentSettings,
  );

  return {
    builder: config?.builder ?? ("page" as const),
    documentId: config?.documentId,
    apps: config?.apps,
    loading,
    progressSteps,
    messages,
    draft,
    setDraft,
    attachedBlock,
    conversationId,
    applyError,
    clearApplyError,
    openPanel,
    selectedBlockId,
    selectedBlockType: selectedBlockType ?? undefined,
    focusAttachedBlock: () => {
      if (attachedBlock) focusBlock(attachedBlock.id);
    },
    focusBlock,
    attachSelectedBlock: () => {
      actionsBridge.current?.attachSelectedBlock();
    },
    clearAttachedBlock: () => {
      actionsBridge.current?.clearAttachedBlock();
    },
    runQuickAction: async (
      label: string,
      actionId: string,
      options?: QuickActionOptions,
    ) => {
      await actionsBridge.current?.runQuickAction(label, actionId, options);
    },
    openCustomInPanel: () => {
      actionsBridge.current?.openCustomInPanel();
    },
    applyProposal: (proposal: DocumentProposal, messageId?: string) => {
      actionsBridge.current?.applyProposal(proposal, messageId);
    },
    confirmPendingSlug: (messageId: string) => {
      const message = useBuilderAIStore
        .getState()
        .messages.find((entry) => entry.id === messageId);

      const slug = message?.pendingSlug?.trim();

      if (!slug) return;

      applyDocumentSettings({ slug });
      updateMessage(messageId, { pendingSlug: null });
    },
    dismissPendingSlug: (messageId: string) => {
      updateMessage(messageId, { pendingSlug: null });
    },
    discardProposal,
  };
}

export function useBuilderAIContext() {
  return useBuilderAI();
}

export function useAttachedBlockLabel(blockId: string | null | undefined) {
  const store = useEditorStateStore();
  const t = useI18n();

  return useStore(store, (state) => {
    if (!blockId) return null;

    const entry = state.indexes[blockId];

    if (!entry) return blockId;

    const displayName = state.blocks[entry.block.type]?.displayName;

    if (typeof displayName === "string" && t.has(displayName as any)) {
      return String(t(displayName as any));
    }

    return typeof displayName === "string" ? displayName : entry.block.type;
  });
}
