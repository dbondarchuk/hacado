"use client";

import { editorDraftWasPatched, type AvoContext } from "@hacado/ai-avo";
import { stockMediaApi } from "@hacado/api-sdk/admin/stock-media";
import { useI18n } from "@hacado/i18n/client";
import {
  requestOpenAvo,
  requestRegisterAvoSurface,
  requestUnregisterAvoSurface,
  subscribeAvoFormFill,
  type AvoSurfaceBridgeTurnInput,
  type AvoSurfaceBridgeTurnResult,
} from "@hacado/ui-admin-kit/ai";
import { Button } from "@hacado/ui/button";
import { DropdownMenuItem } from "@hacado/ui/dropdown-menu";
import { SplitButton } from "@hacado/ui/split-button";
import { Sparkles } from "lucide-react";
import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import type { UseFormReturn } from "react-hook-form";
import { generateBlogPostAi } from "../actions";
import type { BlogPostUpdateModel } from "../models";
import {
  BlogAdminKeys,
  BlogAdminNamespace,
  blogAdminNamespace,
} from "../translations/types";
import {
  BLOG_AI_ACTIONS,
  getBlogAiAction,
  type BlogAiActionId,
} from "./actions";
import {
  applyBlogAvoFormFill,
  applyBlogProposalToForm,
} from "./apply-blog-proposal";
import { plateValueToPlainText } from "./corpus";
import {
  BLOG_AI_SSE_DELTA,
  BLOG_AI_SSE_PROGRESS,
  type BlogAiDeltaPayload,
  type BlogAiProgressPayload,
} from "./events";

const TOOLBAR_GAP_PX = 4;
const ASK_AI_BUTTON_CLASS = "h-7 shrink-0 gap-1.5 text-xs";
const ACTION_BUTTON_CLASS = "h-7 shrink-0 px-2 text-xs";

type ResolvedAction = {
  id: BlogAiActionId;
  label: string;
};

function looksLikeJsonPayload(text: string): boolean {
  const trimmed = text.trim();
  return trimmed.startsWith("{") || trimmed.startsWith("```");
}

async function resolveBlogStockUrl(query: string): Promise<string | undefined> {
  try {
    const search = await stockMediaApi.search({
      provider: "unsplash",
      type: "photo",
      query: query.trim(),
      page: 1,
      limit: 1,
    });

    const photo = search.items[0];
    if (!photo) return undefined;

    void stockMediaApi
      .trackDownload({
        provider: "unsplash",
        downloadLocation: photo.downloadLocation,
      })
      .catch(() => undefined);

    return photo.urls.regular;
  } catch {
    return undefined;
  }
}

export type BlogPostAiChromeApi = {
  toolbar: ReactNode;
};

function BlogAskAIToolbar(props: {
  actions: ResolvedAction[];
  disabled?: boolean;
  openLabel: string;
  onOpenAvo: () => void;
  onQuickAction: (action: ResolvedAction) => void;
}) {
  const containerRef = useRef<HTMLDivElement>(null);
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
      {props.openLabel}
    </>
  );

  const overflowMenu = overflowActions.map((action) => (
    <DropdownMenuItem
      key={action.id}
      disabled={props.disabled}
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
        <div className="shrink-0">
          {useSplit ? (
            <SplitButton
              type="button"
              size="sm"
              variant="secondary"
              className={ASK_AI_BUTTON_CLASS}
              disabled={props.disabled}
              onClick={props.onOpenAvo}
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
              disabled={props.disabled}
              onClick={props.onOpenAvo}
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
            disabled={props.disabled}
            onClick={() => props.onQuickAction(action)}
          >
            {action.label}
          </Button>
        ))}
      </div>
    </div>
  );
}

/** Ask Avo toolbar above the editor; opens Avo for chat / quick actions. */
export function BlogPostAiChrome({
  appId,
  postId,
  form,
  slugManuallyChanged,
  onSlugManualChange,
  generateSlug,
  setContentMarkdown,
  disabled,
  children,
}: {
  appId: string;
  postId?: string;
  form: UseFormReturn<BlogPostUpdateModel>;
  slugManuallyChanged: boolean;
  onSlugManualChange: () => void;
  generateSlug: (title: string) => string;
  /** Apply body markdown through the live Plate editor (tables, headings, …). */
  setContentMarkdown: (markdown: string) => void;
  disabled?: boolean;
  children: (api: BlogPostAiChromeApi) => ReactNode;
}) {
  const t = useI18n<BlogAdminNamespace, BlogAdminKeys>(blogAdminNamespace);

  const quickActions = useMemo<ResolvedAction[]>(
    () =>
      BLOG_AI_ACTIONS.filter(
        (action) => action.id !== "custom_instruction",
      ).map((action) => ({
        id: action.id,
        label: t(action.labelKey),
      })),
    [t],
  );

  const tAll = useI18n();

  const buildAvoContext = useCallback((): AvoContext => {
    const values = form.getValues();
    const route =
      typeof window !== "undefined" ? window.location.pathname : "/dashboard";

    return {
      route,
      surface: "blog",
      entityType: "blog-post",
      entityId: postId ?? null,
      mode: postId ? "edit" : "create",
      summary: {
        title: values.title,
        slug: values.slug,
        dirtyFields: form.formState.dirtyFields
          ? Object.keys(form.formState.dirtyFields)
          : undefined,
        contentPreview: plateValueToPlainText(values.content).slice(0, 200),
        appId,
      },
    };
  }, [appId, form, postId]);

  const applyInputRef = useRef({
    form,
    slugManuallyChanged,
    onSlugManualChange,
    generateSlug,
    setContentMarkdown,
  });

  applyInputRef.current = {
    form,
    slugManuallyChanged,
    onSlugManualChange,
    generateSlug,
    setContentMarkdown,
  };

  const runTurn = useCallback(
    async (
      input: AvoSurfaceBridgeTurnInput,
    ): Promise<AvoSurfaceBridgeTurnResult> => {
      const trimmed = input.message.trim();

      if (!trimmed) {
        return { status: "error", message: t("ai.errorGeneric") };
      }

      const values = form.getValues();
      const actionId = input.actionId?.trim() || "custom_instruction";

      try {
        const result = await generateBlogPostAi(
          appId,
          {
            actionId,
            instruction: trimmed,
            postId,
            title: values.title,
            slug: values.slug,
            tags: values.tags,
            contentText: plateValueToPlainText(values.content),
            publicationDate: values.publicationDate,
            isPublished: values.isPublished,
            featuredImage: values.featuredImage,
          },
          {
            signal: input.signal,
            onEvent: (event, data) => {
              if (event === BLOG_AI_SSE_PROGRESS) {
                const payload = data as BlogAiProgressPayload | undefined;
                if (!payload) return;

                const label =
                  payload.labelKey && tAll.has(payload.labelKey)
                    ? String(tAll(payload.labelKey))
                    : payload.label;

                if (label) input.onProgress?.(label);
                return;
              }

              if (event === BLOG_AI_SSE_DELTA) {
                const payload = data as BlogAiDeltaPayload | undefined;
                if (!payload?.text) return;
                if (looksLikeJsonPayload(payload.text)) return;

                input.onTextDelta?.(payload.text);
              }
            },
          },
        );

        if (result.status === "waiting_for_user") {
          return {
            status: "waiting_for_user",
            askUser: result.askUser,
            text: result.text,
            proposals: result.relatedProposals,
          };
        }

        const patched = editorDraftWasPatched(result.proposal);

        if (patched) {
          let featuredImage: string | undefined;

          if (result.proposal.featuredImageQuery?.trim()) {
            featuredImage = await resolveBlogStockUrl(
              result.proposal.featuredImageQuery,
            );
          }

          await applyBlogProposalToForm(
            applyInputRef.current,
            result.proposal,
            featuredImage,
          );
        }

        return {
          status: "completed",
          text: result.proposal.summary?.trim() || t("ai.summaryFallback"),
          applied: patched,
          proposals: result.relatedProposals,
        };
      } catch (error: any) {
        if (
          (error instanceof DOMException && error.name === "AbortError") ||
          (error instanceof Error && error.name === "AbortError") ||
          input.signal?.aborted
        ) {
          return { status: "error", message: "Aborted" };
        }

        return {
          status: "error",
          message: error?.message || t("ai.errorGeneric"),
        };
      }
    },
    [appId, form, postId, t, tAll],
  );

  const openInAvo = useCallback(
    (input?: { prompt?: string; actionId?: string; autoSubmit?: boolean }) => {
      requestOpenAvo({
        context: buildAvoContext(),
        prompt: input?.prompt,
        actionId: input?.actionId,
        autoSubmit: input?.autoSubmit,
      });
    },
    [buildAvoContext],
  );

  useEffect(() => {
    const syncRegistration = () => {
      requestRegisterAvoSurface({
        surface: "blog",
        context: buildAvoContext(),
        getContext: buildAvoContext,
        runTurn,
      });
    };

    syncRegistration();
    const subscription = form.watch(() => syncRegistration());

    return () => {
      subscription.unsubscribe();
      requestUnregisterAvoSurface("blog");
    };
  }, [buildAvoContext, form, runTurn]);

  useEffect(() => {
    return subscribeAvoFormFill((detail) => {
      if (detail.surface !== "blog") return;

      void applyBlogAvoFormFill(
        {
          form,
          slugManuallyChanged,
          onSlugManualChange,
          generateSlug,
          setContentMarkdown,
        },
        detail.proposal,
      );
    });
  }, [
    form,
    generateSlug,
    onSlugManualChange,
    setContentMarkdown,
    slugManuallyChanged,
  ]);

  const toolbar = (
    <BlogAskAIToolbar
      actions={quickActions}
      disabled={disabled}
      openLabel={t("ai.open")}
      onOpenAvo={() => openInAvo()}
      onQuickAction={(action) => {
        const definition = getBlogAiAction(action.id);

        openInAvo({
          prompt: definition?.message ?? action.label,
          actionId: action.id,
          autoSubmit: true,
        });
      }}
    />
  );

  return <>{children({ toolbar })}</>;
}
