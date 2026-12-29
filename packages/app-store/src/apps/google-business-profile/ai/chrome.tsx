"use client";

import type { AvoContext } from "@hacado/ai-avo";
import { useI18n } from "@hacado/i18n/client";
import {
  requestOpenAvo,
  requestRegisterAvoSurface,
  requestUnregisterAvoSurface,
  subscribeAvoFormFill,
} from "@hacado/ui-admin-kit/ai";
import { Button } from "@hacado/ui/button";
import { Sparkles } from "lucide-react";
import { useCallback, useEffect, useRef } from "react";
import { matchesAvoEditorSnapshot } from "../../../lib/avo-editor-snapshot";
import {
  GoogleBusinessProfileAdminKeys,
  GoogleBusinessProfileAdminNamespace,
  googleBusinessProfileAdminNamespace,
} from "../translations/types";
import { applyGbpPostProposal } from "./apply-post-proposal";
import { getGbpPostAiAction } from "./post-actions";
import type { GbpPostAiDraftContext } from "./post-schema";

const SURFACE = "google-business-profile";

export function GoogleBusinessProfilePostAiChrome({
  appId,
  postName,
  draft,
  disabled,
  onApply,
}: {
  appId: string;
  postName?: string;
  draft: GbpPostAiDraftContext;
  disabled?: boolean;
  onApply: (next: GbpPostAiDraftContext) => void;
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
      entityType: "google-business-post",
      entityId: postName ?? null,
      mode: postName ? "edit" : "create",
      summary: {
        title: draftRef.current.summary,
        appId,
      },
    };
  }, [appId, postName]);

  const prepareBackgroundTurn = useCallback(
    (input: { message: string; actionId?: string }) => {
      const current = draftRef.current;
      return {
        kind: "app_editor" as const,
        surface: SURFACE,
        appId,
        request: {
          actionId: input.actionId?.trim() || "custom_instruction",
          instruction: input.message.trim(),
          ...current,
        },
        snapshot: { postName: postName ?? null, draft: current },
      };
    },
    [appId, postName],
  );

  const browserAction = useCallback(
    async (action: Record<string, unknown>, apply: boolean) => {
      const current = draftRef.current;
      if (
        !matchesAvoEditorSnapshot(action, {
          appId,
          surface: SURFACE,
          snapshot: { postName: postName ?? null, draft: current },
        })
      ) {
        throw new Error(
          "The post changed. Restore the original draft before applying.",
        );
      }

      if (apply) {
        onApply(
          applyGbpPostProposal(
            current,
            (action.proposal as Record<string, unknown>) ?? {},
          ),
        );
      }
    },
    [appId, onApply, postName],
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

      onApply(applyGbpPostProposal(draftRef.current, detail.proposal));
    });
  }, [onApply]);

  return (
    <div className="flex flex-wrap gap-2">
      <Button
        type="button"
        variant="outline"
        size="sm"
        disabled={disabled}
        onClick={() => openInAvo()}
      >
        <Sparkles className="size-3.5" />
        {t("ai.open")}
      </Button>
      <Button
        type="button"
        variant="ghost"
        size="sm"
        disabled={disabled}
        onClick={() => {
          const action = getGbpPostAiAction("write_post");
          openInAvo({
            prompt: action?.message,
            actionId: "write_post",
            autoSubmit: true,
          });
        }}
      >
        {t("ai.actions.writePost")}
      </Button>
    </div>
  );
}
