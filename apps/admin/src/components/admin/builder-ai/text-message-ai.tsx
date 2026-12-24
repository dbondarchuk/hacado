"use client";

import {
  PersistentAvoTaskError,
  runPersistentAvoChat,
} from "@/components/admin/avo/persistent-chat";

import { openBuilderAvo } from "@/components/admin/avo/open-avo";
import type {
  AvoSurfaceTurnInput,
  AvoSurfaceTurnResult,
} from "@/components/admin/avo/types";
import {
  computeDocumentRevision,
  type BuilderDocumentSettings,
  type DocumentSettingsProposal,
} from "@hacado/ai-builder-core/client";
import { TEXT_MESSAGE_AI_SENTINEL_DOCUMENT } from "@hacado/ai-builder-text-message";
import type { AllKeys } from "@hacado/i18n";
import { resolveI18nLabel, useI18n } from "@hacado/i18n/client";
import { Button } from "@hacado/ui/button";
import { DropdownMenuItem } from "@hacado/ui/dropdown-menu";
import { SplitButton } from "@hacado/ui/split-button";
import { Sparkles } from "lucide-react";
import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import {
  fetchBuilderAICapabilities,
  type BuilderAIDocumentAction,
} from "./api";
import { builderActionMatches } from "./browser-action";
import { registerBuilderAIActions, useBuilderAI } from "./context";
import { useBuilderAIStore } from "./store";
import type { BuilderAIChatMessage } from "./types";

type I18nT = {
  (key: AllKeys, args?: Record<string, any>): string;
  has: (key: string) => boolean;
};

type ResolvedAction = {
  id: string;
  label: string;
  message: string;
};

function createId() {
  return (
    globalThis.crypto?.randomUUID?.() ??
    `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`
  );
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

function toConversationHistory(
  messages: BuilderAIChatMessage[],
): Array<{ role: "user" | "assistant"; content: string }> {
  return messages
    .filter((message) => message.content.trim().length > 0)
    .slice(-12)
    .map((message) => ({
      role: message.role,
      content: message.content,
    }));
}

function resolveActionLabel(
  t: I18nT,
  action: { labelKey: string; label?: string },
): string {
  if (t.has(action.labelKey)) {
    return String(t(action.labelKey as AllKeys));
  }

  return action.label || action.labelKey;
}

function mapDocumentAction(
  t: I18nT,
  action: BuilderAIDocumentAction,
): ResolvedAction {
  const label = resolveActionLabel(t, action);

  return {
    id: action.id,
    label,
    message: actionMessages[action.id] ?? action.label ?? label,
  };
}

const actionMessages: Record<string, string> = {
  shorten: "Shorten this text message while keeping Mustache variables.",
  rewrite:
    "Rewrite this text message for clarity while keeping Mustache variables.",
  friendlier:
    "Make this text message friendlier while keeping Mustache variables.",
  make_professional:
    "Make this text message more professional while keeping Mustache variables.",
  ensure_variables:
    "Update this text message to use Mustache template variables from getTemplateArgs instead of hard-coded sample values.",
};

function isAbortError(error: unknown): boolean {
  return (
    (error instanceof DOMException && error.name === "AbortError") ||
    (error instanceof Error && error.name === "AbortError")
  );
}

export type TextMessageAIRuntimeProps = {
  documentId?: string;
  args?: Record<string, unknown>;
  documentSettings?: BuilderDocumentSettings;
};

/** Settings-only AI runtime for SMS templates (no block editor). */
export function TextMessageAIRuntime(props: TextMessageAIRuntimeProps) {
  const t = useI18n("builder");
  const tAll = useI18n();
  const setConfig = useBuilderAIStore((s) => s.setConfig);
  const registerSurfaceRunTurn = useBuilderAIStore(
    (s) => s.registerSurfaceRunTurn,
  );

  const setMessages = useBuilderAIStore((s) => s.setMessages);
  const setApplyError = useBuilderAIStore((s) => s.setApplyError);
  const setConversationId = useBuilderAIStore((s) => s.setConversationId);
  const setEditorSelection = useBuilderAIStore((s) => s.setEditorSelection);

  useEffect(() => {
    setConfig({
      builder: "text-message",
      documentId: props.documentId,
      documentSettings: props.documentSettings,
    });
  }, [props.documentId, props.documentSettings, setConfig]);

  useEffect(() => {
    setEditorSelection({ selectedBlockId: null, selectedBlockType: null });
  }, [setEditorSelection]);

  const resolveToolStepLabel = useCallback(
    (step: { label: string; labelKey?: string }) =>
      resolveI18nLabel(tAll, step, "admin"),
    [tAll],
  );

  const applySettingsProposalSafely = useCallback(
    (next: DocumentSettingsProposal) => {
      const immediate: Partial<BuilderDocumentSettings> = {
        ...next.settings,
      };

      if (Object.keys(immediate).length) {
        useBuilderAIStore.getState().applyDocumentSettings(immediate);
      }

      return { applied: immediate };
    },
    [],
  );

  const surfaceRunTurn = useCallback(
    async (input: AvoSurfaceTurnInput): Promise<AvoSurfaceTurnResult> => {
      const trimmed = input.message.trim();

      if (!trimmed) {
        return { status: "error", message: t("ai.requestFailed") };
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
          createdAt: Date.now(),
        },
      ]);

      try {
        const document = TEXT_MESSAGE_AI_SENTINEL_DOCUMENT as any;
        const documentRevision = computeDocumentRevision(document);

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
            surface: "text-message",
            mode: props.documentId ? "edit" : "create",
          },
          signal: input.signal,
          handlers: {
            onTextDelta: input.onTextDelta,
            onImageAnalysis: input.onImageAnalysis,
            onBuilderStep: (step) => {
              if (step.phase === "start") {
                input.onProgress?.(resolveToolStepLabel(step));
              }
            },
          },
          builderRequest: {
            builder: "text-message",
            document,
            documentRevision,
            documentId: props.documentId,
            conversationId,
            actionId: input.actionId,
            message: trimmed,
            messages: priorHistory,
            args: props.args,
            documentSettings:
              useBuilderAIStore.getState().config?.documentSettings,
            selection: {
              builder: "text-message",
              documentId: props.documentId,
              documentRevision,
              selectionType: "document",
              selectedBlockIds: [],
              selectedBlockTypes: [],
              selectedSlot: null,
            },
          },
        });

        if (response.status === "waiting_for_user") return response;

        return { ...response, status: "completed", text: response.text };
      } catch (error) {
        if (error instanceof PersistentAvoTaskError) throw error;
        if (isAbortError(error) || input.signal?.aborted) {
          return { status: "error", message: "Aborted" };
        }

        return {
          status: "error",
          message:
            error instanceof Error ? error.message : t("ai.requestFailed"),
        };
      }
    },
    [
      applySettingsProposalSafely,
      props.args,
      props.documentId,
      resolveToolStepLabel,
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
          if (
            !builderActionMatches(action, {
              builder: "text-message",
              documentId: props.documentId,
              documentRevision: computeDocumentRevision(
                TEXT_MESSAGE_AI_SENTINEL_DOCUMENT as any,
              ),
              documentSettings: config?.documentSettings,
            })
          ) {
            throw new Error(
              "The message changed. Restore its original settings before applying.",
            );
          }

          if (apply && action.settingsProposal) {
            applySettingsProposalSafely(
              action.settingsProposal as DocumentSettingsProposal,
            );
          }
        }),
    [props.documentId, applySettingsProposalSafely],
  );

  const runQuickAction = useCallback(
    async (label: string, actionId: string) => {
      openBuilderAvo({
        builder: "text-message",
        documentId: props.documentId,
        prompt: label,
        actionId,
        autoSubmit: true,
      });
    },
    [props.documentId],
  );

  const openCustomInPanel = useCallback(() => {
    openBuilderAvo({
      builder: "text-message",
      documentId: props.documentId,
    });
  }, [props.documentId]);

  useEffect(() => {
    registerBuilderAIActions({
      runQuickAction: (label, actionId) => runQuickAction(label, actionId),
      openCustomInPanel,
      applyProposal: () => undefined,
      attachSelectedBlock: () => undefined,
      clearAttachedBlock: () => undefined,
    });

    return () => registerBuilderAIActions(null);
  }, [openCustomInPanel, runQuickAction]);

  return null;
}

function useTextMessageAIActions() {
  const t = useI18n();
  const [actions, setActions] = useState<ResolvedAction[]>([]);

  useEffect(() => {
    let cancelled = false;

    async function load() {
      try {
        const result = await fetchBuilderAICapabilities({
          builder: "text-message",
        });

        if (cancelled) return;

        setActions(
          (result.documentActions ?? []).map((action) =>
            mapDocumentAction(t, action),
          ),
        );
      } catch {
        if (!cancelled) setActions([]);
      }
    }

    void load();

    return () => {
      cancelled = true;
    };
  }, [t]);

  return actions;
}

const TOOLBAR_GAP_PX = 4;
const ASK_AI_BUTTON_CLASS = "h-7 shrink-0 gap-1.5 text-xs";
const ACTION_BUTTON_CLASS = "h-7 shrink-0 px-2 text-xs";

function TextMessageAskAIToolbar(props: {
  actions: ResolvedAction[];
  loading: boolean;
  onOpenChat: () => void;
  onQuickAction: (action: ResolvedAction) => void;
}) {
  const t = useI18n("builder");
  const containerRef = useRef<HTMLDivElement>(null);
  const askRef = useRef<HTMLDivElement>(null);
  const measureRef = useRef<HTMLDivElement>(null);
  const [visibleCount, setVisibleCount] = useState(props.actions.length);

  const fitActions = useCallback((available: number, askWidth: number) => {
    const measure = measureRef.current;

    if (!measure) return 0;

    const actionNodes = Array.from(
      measure.querySelectorAll<HTMLElement>("[data-measure-action]"),
    );

    let used = askWidth;
    let count = 0;

    for (const node of actionNodes) {
      const next = used + TOOLBAR_GAP_PX + node.offsetWidth;

      if (next > available) break;

      used = next;
      count += 1;
    }

    return count;
  }, []);

  const recompute = useCallback(() => {
    const container = containerRef.current;
    const measure = measureRef.current;

    if (!container || !measure) return;

    const available = container.clientWidth;
    const plainAsk =
      measure.querySelector<HTMLElement>("[data-measure-ask]")?.offsetWidth ??
      0;

    const splitAsk =
      measure.querySelector<HTMLElement>("[data-measure-ask-split]")
        ?.offsetWidth ?? plainAsk;

    const allFit = fitActions(available, plainAsk);

    if (allFit >= props.actions.length) {
      setVisibleCount(props.actions.length);
      return;
    }

    setVisibleCount(fitActions(available, splitAsk));
  }, [fitActions, props.actions.length]);

  useLayoutEffect(() => {
    recompute();
  }, [props.actions, recompute]);

  useEffect(() => {
    const container = containerRef.current;

    if (!container || typeof ResizeObserver === "undefined") return;

    const observer = new ResizeObserver(() => recompute());
    observer.observe(container);

    return () => observer.disconnect();
  }, [recompute]);

  const visibleActions = props.actions.slice(0, visibleCount);
  const overflowActions = props.actions.slice(visibleCount);
  const useSplit = overflowActions.length > 0;

  const askLabel = (
    <>
      <Sparkles className="size-3.5" />
      {t("ai.textMessage.openChat")}
    </>
  );

  const overflowMenu = overflowActions.map((action) => (
    <DropdownMenuItem
      key={action.id}
      disabled={props.loading}
      onSelect={() => props.onQuickAction(action)}
    >
      {action.label}
    </DropdownMenuItem>
  ));

  return (
    <div
      ref={containerRef}
      className="relative flex min-w-0 w-full items-center"
    >
      <div
        ref={measureRef}
        aria-hidden
        className="pointer-events-none invisible absolute inset-x-0 top-0 flex h-0 overflow-hidden whitespace-nowrap"
      >
        <Button
          type="button"
          size="sm"
          variant="secondary"
          data-measure-ask=""
          className={ASK_AI_BUTTON_CLASS}
          tabIndex={-1}
        >
          {askLabel}
        </Button>
        <div data-measure-ask-split="" className="inline-flex items-stretch">
          <Button
            type="button"
            size="sm"
            variant="secondary"
            className={ASK_AI_BUTTON_CLASS}
            tabIndex={-1}
          >
            {askLabel}
          </Button>
          <Button
            type="button"
            size="sm"
            variant="secondary"
            className="h-7 rounded-l-none border-l-0 px-2"
            tabIndex={-1}
          >
            ▾
          </Button>
        </div>
        {props.actions.map((action) => (
          <Button
            key={action.id}
            type="button"
            size="sm"
            variant="ghost"
            data-measure-action={action.id}
            className={ACTION_BUTTON_CLASS}
            tabIndex={-1}
          >
            {action.label}
          </Button>
        ))}
      </div>

      <div className="flex min-w-0 items-center gap-1 overflow-hidden">
        <div ref={askRef} className="shrink-0">
          {useSplit ? (
            <SplitButton
              type="button"
              size="sm"
              variant="secondary"
              className={ASK_AI_BUTTON_CLASS}
              disabled={props.loading}
              onClick={props.onOpenChat}
              dropdownChildren={overflowMenu}
            >
              {askLabel}
            </SplitButton>
          ) : (
            <Button
              type="button"
              size="sm"
              variant="secondary"
              className={ASK_AI_BUTTON_CLASS}
              disabled={props.loading}
              onClick={props.onOpenChat}
            >
              {askLabel}
            </Button>
          )}
        </div>

        {visibleActions.map((action) => (
          <Button
            key={action.id}
            type="button"
            size="sm"
            variant="ghost"
            className={ACTION_BUTTON_CLASS}
            disabled={props.loading}
            onClick={() => props.onQuickAction(action)}
          >
            {action.label}
          </Button>
        ))}
      </div>
    </div>
  );
}

/** Ask Avo toolbar for text-message builder (chat lives in the shared Avo sidebar). */
export function TextMessageAIChrome(props: {
  documentId?: string;
  args?: Record<string, unknown>;
  documentSettings?: BuilderDocumentSettings;
  children: (toolbar: ReactNode) => ReactNode;
}) {
  const ai = useBuilderAI();
  const actions = useTextMessageAIActions();
  const registerOpenPanel = useBuilderAIStore((s) => s.registerOpenPanel);

  useEffect(() => {
    return registerOpenPanel(() => {
      openBuilderAvo({
        builder: "text-message",
        documentId: props.documentId,
      });
    });
  }, [props.documentId, registerOpenPanel]);

  const toolbar = (
    <TextMessageAskAIToolbar
      actions={actions}
      loading={ai.loading}
      onOpenChat={() => {
        openBuilderAvo({
          builder: "text-message",
          documentId: props.documentId,
        });
      }}
      onQuickAction={(action) => {
        openBuilderAvo({
          builder: "text-message",
          documentId: props.documentId,
          prompt: action.message,
          actionId: action.id,
          autoSubmit: true,
        });
      }}
    />
  );

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <TextMessageAIRuntime
        documentId={props.documentId}
        args={props.args}
        documentSettings={props.documentSettings}
      />
      {props.children(toolbar)}
    </div>
  );
}
