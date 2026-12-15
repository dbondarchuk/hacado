"use client";

import type {
  AvoContext,
  AvoContextAttachment,
  AvoProposal,
} from "@hacado/ai-avo/contracts";
import { useI18n } from "@hacado/i18n/client";
import {
  requestOpenAvo,
  requestRegisterAvoSurface,
  requestUnregisterAvoSurface,
  type AvoSurfaceBridgeTurnInput,
  type AvoSurfaceBridgeTurnResult,
} from "@hacado/ui-admin-kit/ai";
import { Button } from "@hacado/ui/button";
import { useWebsiteUrl } from "@hacado/ui/context";
import { Popover, PopoverContent, PopoverTrigger } from "@hacado/ui/popover";
import { Sparkles } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { useFormContext } from "react-hook-form";
import { generateGiftCardDesignAi } from "../actions";
import { useEditorStore } from "../designer/lib/store";
import type { Design } from "../designer/lib/types";
import type { GiftCardAiGenerateAction } from "../models";
import {
  GiftCardStudioAdminKeys,
  GiftCardStudioAdminNamespace,
  giftCardStudioAdminNamespace,
} from "../translations/types";
import { GIFT_CARD_AI_ACTIONS, getGiftCardAiAction } from "./actions";
import {
  GIFT_CARD_AI_SSE_DELTA,
  GIFT_CARD_AI_SSE_MEDIA,
  GIFT_CARD_AI_SSE_PROGRESS,
  type GiftCardAiDeltaPayload,
  type GiftCardAiProgressPayload,
} from "./events";
import { resolveGiftCardProposalImages } from "./resolve-proposal-images";

const SURFACE = "gift-card-design";

function looksLikeJsonPayload(text: string): boolean {
  const trimmed = text.trim();
  return trimmed.startsWith("{") || trimmed.startsWith("```");
}

export function applyGiftCardAvoProposal(
  proposal: AvoProposal,
  input: {
    replaceDesign: (design: Design) => void;
    setName: (name: string) => void;
  },
) {
  const payload = proposal.payload;

  if (!payload || typeof payload !== "object") return;

  const record = payload as Record<string, unknown>;

  if (record.design && typeof record.design === "object") {
    input.replaceDesign(record.design as Design);
  }

  const name = record.name;
  if (typeof name === "string" && name.trim()) {
    input.setName(name.trim().slice(0, 64));
  }
}

export function GiftCardAvoLauncher(props: {
  appId: string;
  designId?: string;
  disabled?: boolean;
  className?: string;
}) {
  const t = useI18n<GiftCardStudioAdminNamespace, GiftCardStudioAdminKeys>(
    giftCardStudioAdminNamespace,
  );

  const tAdmin = useI18n("admin");
  const tAll = useI18n();
  const websiteUrl = useWebsiteUrl();
  const form = useFormContext<{ name?: string }>();
  const design = useEditorStore((state) => state.design);
  const selectedElements = useEditorStore((state) => state.selectedElements);
  const replaceDesign = useEditorStore((state) => state.replaceDesign);
  const [open, setOpen] = useState(false);

  const buildContext = useCallback((): AvoContext => {
    const route =
      typeof window !== "undefined" ? window.location.pathname : "/dashboard";

    return {
      route,
      surface: SURFACE,
      entityType: "gift-card-design",
      entityId: props.designId ?? null,
      mode: props.designId ? "edit" : "create",
      summary: {
        title: form.getValues("name") || undefined,
        appId: props.appId,
        elementCount: design.elements.length,
        selectedCount: selectedElements.length,
      },
    };
  }, [
    design.elements.length,
    form,
    props.appId,
    props.designId,
    selectedElements.length,
  ]);

  const getAttachable = useCallback((): AvoContextAttachment | null => {
    if (!selectedElements.length) return null;

    if (selectedElements.length === 1) {
      const id = selectedElements[0]!;
      const element = design.elements.find((entry) => entry.id === id);

      return {
        kind: "gift-card-selection",
        id,
        label: element ? `${element.type} · ${element.id}` : id,
        data: {
          selectionIds: selectedElements,
          type: element?.type,
        },
      };
    }

    return {
      kind: "gift-card-selection",
      id: selectedElements.join(","),
      label: `${selectedElements.length} selected elements`,
      data: { selectionIds: selectedElements },
    };
  }, [design.elements, selectedElements]);

  const runTurn = useCallback(
    async (
      input: AvoSurfaceBridgeTurnInput,
    ): Promise<AvoSurfaceBridgeTurnResult> => {
      const trimmed = input.message.trim();

      if (!trimmed) {
        return { status: "error", message: t("designer.ai.emptyInstruction") };
      }

      const actionId = input.actionId?.trim() || "custom_instruction";
      const { design: liveDesign, selectedElements: liveSelection } =
        useEditorStore.getState();

      const attachmentIds =
        input.attachment?.kind === "gift-card-selection" &&
        input.attachment.data &&
        typeof input.attachment.data === "object" &&
        Array.isArray(
          (input.attachment.data as { selectionIds?: unknown }).selectionIds,
        )
          ? (
              input.attachment.data as { selectionIds: string[] }
            ).selectionIds.filter((id) => typeof id === "string")
          : null;

      const selectionIds = attachmentIds?.length
        ? attachmentIds
        : liveSelection;

      const currentName = String(form.getValues("name") ?? "");
      const needsDesignName =
        !props.designId ||
        !currentName.trim() ||
        liveDesign.elements.length === 0;

      try {
        const result = await generateGiftCardDesignAi(
          props.appId,
          {
            actionId,
            instruction: trimmed,
            designId: props.designId,
            design: liveDesign as unknown as GiftCardAiGenerateAction["design"],
            selectionIds,
            currentName,
            needsDesignName,
          },
          {
            signal: input.signal,
            requestId: input.requestId,
            onEvent: (event, data) => {
              if (event === GIFT_CARD_AI_SSE_PROGRESS) {
                const payload = data as GiftCardAiProgressPayload | undefined;
                if (!payload) return;

                const label =
                  payload.labelKey && tAll.has(payload.labelKey)
                    ? String(tAll(payload.labelKey))
                    : payload.label;

                if (label) input.onProgress?.(label);
                return;
              }

              if (event === GIFT_CARD_AI_SSE_DELTA) {
                const payload = data as GiftCardAiDeltaPayload | undefined;
                if (!payload?.text) return;
                if (looksLikeJsonPayload(payload.text)) return;

                input.onTextDelta?.(payload.text);
                return;
              }

              if (event === GIFT_CARD_AI_SSE_MEDIA) {
                const media = data as {
                  storageKey?: string;
                  url?: string;
                  labelKey?: string;
                  viewport?: string;
                };

                if (media.storageKey && media.url && media.labelKey)
                  input.onMedia?.(
                    media as {
                      storageKey: string;
                      url: string;
                      labelKey: string;
                      viewport?: string;
                    },
                  );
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

        if (!("proposal" in result)) {
          return {
            status: "completed",
            text: result.summary || t("designer.ai.summaryFallback"),
            proposals: result.relatedProposals,
          };
        }

        const resolved = await resolveGiftCardProposalImages(
          result.proposal,
          websiteUrl,
        );

        replaceDesign(resolved);

        const suggestedName = result.proposal.name?.trim();

        if (suggestedName && !currentName.trim()) {
          form.setValue("name", suggestedName.slice(0, 64), {
            shouldDirty: true,
            shouldValidate: true,
          });
        }

        return {
          status: "completed",
          text:
            result.proposal.summary?.trim() || t("designer.ai.summaryFallback"),
          applied: true,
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
          message: error?.message || t("designer.ai.errorGeneric"),
        };
      }
    },
    [form, props.appId, props.designId, replaceDesign, t, tAll, websiteUrl],
  );

  useEffect(() => {
    requestRegisterAvoSurface({
      surface: SURFACE,
      context: buildContext(),
      getContext: buildContext,
      getAttachable,
      runTurn,
    });

    return () => requestUnregisterAvoSurface(SURFACE);
  }, [buildContext, getAttachable, runTurn]);

  const openAvo = useCallback(
    (input?: { prompt?: string; actionId?: string; autoSubmit?: boolean }) => {
      setOpen(false);
      const attachable = getAttachable();

      requestOpenAvo({
        context: buildContext(),
        prompt: input?.prompt,
        actionId: input?.actionId,
        autoSubmit: input?.autoSubmit,
        attachment: attachable,
      });
    },
    [buildContext, getAttachable],
  );

  const avoLabel = tAdmin.has("avo.open")
    ? String(tAdmin("avo.open"))
    : t("designer.ai.title");

  const openLabel = t("designer.toolbar.openAiPanel");

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          type="button"
          variant={open ? "secondary" : "ghost"}
          size="icon"
          className={["shrink-0 size-8 sm:size-9", props.className]
            .filter(Boolean)
            .join(" ")}
          disabled={props.disabled}
          aria-expanded={open}
          aria-label={openLabel}
          title={openLabel}
        >
          <Sparkles className="size-4" />
        </Button>
      </PopoverTrigger>
      <PopoverContent align="end" className="w-56 p-2">
        <div className="flex flex-col gap-1">
          <Button
            type="button"
            variant="secondary"
            size="sm"
            className="w-full justify-start gap-2"
            disabled={props.disabled}
            onClick={() => openAvo()}
          >
            <Sparkles className="size-3.5" />
            {avoLabel}
          </Button>
          <div className="bg-border my-1 h-px" />
          {GIFT_CARD_AI_ACTIONS.filter(
            (action) => action.id !== "custom_instruction",
          ).map((action) => (
            <Button
              key={action.id}
              type="button"
              size="sm"
              variant="ghost"
              className="h-8 justify-start px-2 text-xs font-normal"
              disabled={props.disabled}
              onClick={() => {
                const definition = getGiftCardAiAction(action.id);

                openAvo({
                  prompt: definition?.message,
                  actionId: action.id,
                  autoSubmit: true,
                });
              }}
            >
              {t(action.labelKey)}
            </Button>
          ))}
        </div>
      </PopoverContent>
    </Popover>
  );
}

export function useGiftCardAvoFormFill() {
  const replaceDesign = useEditorStore((state) => state.replaceDesign);
  const form = useFormContext<{ name?: string }>();

  return useCallback(
    (proposal: AvoProposal) => {
      applyGiftCardAvoProposal(proposal, {
        replaceDesign,
        setName: (name) => {
          const current = String(form.getValues("name") ?? "").trim();
          if (current) return;

          form.setValue("name", name, {
            shouldDirty: true,
            shouldValidate: true,
          });
        },
      });
    },
    [form, replaceDesign],
  );
}
