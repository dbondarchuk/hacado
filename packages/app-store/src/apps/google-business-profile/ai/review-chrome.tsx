"use client";

import type { AvoContext } from "@hacado/ai-avo";
import { useI18n } from "@hacado/i18n/client";
import {
  requestOpenAvo,
  requestRegisterAvoSurface,
  requestUnregisterAvoSurface,
  subscribeAvoFormFill,
} from "@hacado/ui-admin-kit/ai";
import { TextareaGroupHeader } from "@hacado/ui/textarea-group";
import { useCallback, useEffect, useRef } from "react";
import { matchesAvoEditorSnapshot } from "../../../lib/avo-editor-snapshot";
import {
  GoogleBusinessProfileAdminKeys,
  GoogleBusinessProfileAdminNamespace,
  googleBusinessProfileAdminNamespace,
} from "../translations/types";
import { GbpAskAiToolbar } from "./ask-toolbar";
import {
  GBP_REPLY_AI_TOOLBAR_ACTIONS,
  getGbpReplyAiAction,
} from "./reply-actions";

const SURFACE = "google-business-review";

function commentFromProposal(proposal: Record<string, unknown> | undefined) {
  if (!proposal) return undefined;
  if (typeof proposal.comment === "string") return proposal.comment;

  const payload = proposal.payload;
  if (payload && typeof payload === "object") {
    const record = payload as Record<string, unknown>;
    if (typeof record.comment === "string") return record.comment;

    const nested = record.proposal;
    if (nested && typeof nested === "object") {
      const comment = (nested as Record<string, unknown>).comment;
      if (typeof comment === "string") return comment;
    }
  }

  return undefined;
}

export function GoogleBusinessProfileReviewAiChrome({
  appId,
  reviewId,
  author,
  rating,
  reviewComment,
  draft,
  disabled,
  onApply,
}: {
  appId: string;
  reviewId: string;
  author: string;
  rating: number;
  reviewComment: string;
  draft: string;
  disabled?: boolean;
  onApply: (comment: string) => void;
}) {
  const t = useI18n<
    GoogleBusinessProfileAdminNamespace,
    GoogleBusinessProfileAdminKeys
  >(googleBusinessProfileAdminNamespace);

  const draftRef = useRef(draft);
  draftRef.current = draft;

  const buildAvoContext = useCallback((): AvoContext => {
    const route =
      typeof window !== "undefined" ? window.location.pathname : "/dashboard";

    return {
      route,
      surface: SURFACE,
      entityType: "google-business-review",
      entityId: reviewId,
      mode: draftRef.current.trim() ? "edit" : "create",
      summary: {
        title: author,
        appId,
        rating,
        comment: reviewComment,
      },
    };
  }, [appId, author, rating, reviewComment, reviewId]);

  const prepareBackgroundTurn = useCallback(
    (input: { message: string; actionId?: string }) => {
      const reply = draftRef.current;
      return {
        kind: "app_editor" as const,
        surface: SURFACE,
        appId,
        request: {
          actionId: input.actionId?.trim() || "custom_instruction",
          instruction: input.message.trim(),
          reviewId,
          author,
          rating,
          reviewComment,
          reply,
        },
        snapshot: { reviewId, reply },
      };
    },
    [appId, author, rating, reviewComment, reviewId],
  );

  const browserAction = useCallback(
    async (action: Record<string, unknown>, apply: boolean) => {
      const reply = draftRef.current;
      if (
        !matchesAvoEditorSnapshot(action, {
          appId,
          surface: SURFACE,
          snapshot: { reviewId, reply },
        })
      ) {
        throw new Error(
          "The reply changed. Restore the original draft before applying.",
        );
      }

      if (!apply) return;

      const comment = commentFromProposal(
        (action.proposal as Record<string, unknown>) ?? {},
      );

      if (comment) onApply(comment);
    },
    [appId, onApply, reviewId],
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
    requestRegisterAvoSurface({
      surface: SURFACE,
      context: buildAvoContext(),
      getContext: buildAvoContext,
      prepareBackgroundTurn,
      browserAction,
    });

    return () => {
      requestUnregisterAvoSurface(SURFACE);
    };
  }, [buildAvoContext, prepareBackgroundTurn, browserAction]);

  useEffect(() => {
    return subscribeAvoFormFill((detail) => {
      if (detail.surface !== SURFACE) return;

      const comment = commentFromProposal(
        detail.proposal as Record<string, unknown>,
      );

      if (comment) onApply(comment);
    });
  }, [onApply]);

  return (
    <TextareaGroupHeader className="min-w-0 shrink-0">
      <GbpAskAiToolbar
        disabled={disabled}
        openLabel={t("ai.open")}
        actions={GBP_REPLY_AI_TOOLBAR_ACTIONS.map((action) => ({
          id: action.id,
          label: t(action.labelKey),
        }))}
        onOpenAvo={() => openInAvo()}
        onQuickAction={(action) => {
          const definition = getGbpReplyAiAction(action.id);
          const prompt =
            action.id === "write_reply"
              ? t("ai.actions.writeReplyPrompt", {
                  author,
                  rating,
                  comment: reviewComment || t("form.reviews.noComment"),
                })
              : (definition?.message ?? action.label);

          openInAvo({
            prompt,
            actionId: action.id,
            autoSubmit: true,
          });
        }}
      />
    </TextareaGroupHeader>
  );
}
