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
} from "@hacado/ui-admin-kit/ai";
import { Button } from "@hacado/ui/button";
import { useWebsiteUrl } from "@hacado/ui/context";
import { Popover, PopoverContent, PopoverTrigger } from "@hacado/ui/popover";
import { Sparkles } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { useFormContext } from "react-hook-form";
import { matchesAvoEditorSnapshot } from "../../../lib/avo-editor-snapshot";
import { useEditorStore } from "../designer/lib/store";
import type { Design } from "../designer/lib/types";
import type { GiftCardAiGenerateAction } from "../models";
import {
  GiftCardStudioAdminKeys,
  GiftCardStudioAdminNamespace,
  giftCardStudioAdminNamespace,
} from "../translations/types";
import { GIFT_CARD_AI_ACTIONS, getGiftCardAiAction } from "./actions";
import { resolveGiftCardProposalImages } from "./resolve-proposal-images";
import type { GiftCardAiProposal } from "./schema";

const SURFACE = "gift-card-design";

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

  const currentSnapshot = useCallback(
    () => ({
      designId: props.designId ?? null,
      design: useEditorStore.getState().design,
      currentName: String(form.getValues("name") ?? ""),
    }),
    [form, props.designId],
  );

  const prepareBackgroundTurn = useCallback(
    (input: {
      message: string;
      actionId?: string;
      attachment?: AvoContextAttachment | null;
    }) => {
      const snapshot = currentSnapshot();
      const attachmentIds =
        input.attachment?.kind === "gift-card-selection" &&
        Array.isArray(
          (input.attachment.data as { selectionIds?: unknown } | undefined)
            ?.selectionIds,
        )
          ? (
              input.attachment.data as { selectionIds: unknown[] }
            ).selectionIds.filter((id): id is string => typeof id === "string")
          : [];

      const selectionIds = attachmentIds.length
        ? attachmentIds
        : useEditorStore.getState().selectedElements;

      return {
        kind: "app_editor" as const,
        surface: "gift-card-design" as const,
        appId: props.appId,
        request: {
          actionId: input.actionId?.trim() || "custom_instruction",
          instruction: input.message.trim(),
          designId: props.designId,
          design:
            snapshot.design as unknown as GiftCardAiGenerateAction["design"],
          selectionIds,
          currentName: snapshot.currentName,
          needsDesignName:
            !props.designId ||
            !snapshot.currentName.trim() ||
            snapshot.design.elements.length === 0,
        },
        snapshot,
      };
    },
    [currentSnapshot, props.appId, props.designId],
  );

  const browserAction = useCallback(
    async (action: Record<string, unknown>, apply: boolean) => {
      const verify = () => {
        if (
          !matchesAvoEditorSnapshot(action, {
            appId: props.appId,
            surface: SURFACE,
            snapshot: currentSnapshot(),
          })
        ) {
          throw new Error(
            "The gift card design changed. Restore the original design before applying.",
          );
        }
      };

      verify();
      if (!apply) return;

      const proposal = action.proposal as GiftCardAiProposal;
      if (!proposal || typeof proposal !== "object") {
        throw new Error("Invalid gift card proposal");
      }

      const resolved = await resolveGiftCardProposalImages(
        proposal,
        websiteUrl,
      );

      verify();
      replaceDesign(resolved);
      if (proposal.name?.trim() && !currentSnapshot().currentName.trim()) {
        form.setValue("name", proposal.name.trim().slice(0, 64), {
          shouldDirty: true,
          shouldValidate: true,
        });
      }
    },
    [currentSnapshot, form, props.appId, replaceDesign, websiteUrl],
  );

  useEffect(() => {
    requestRegisterAvoSurface({
      surface: SURFACE,
      context: buildContext(),
      getContext: buildContext,
      getAttachable,
      prepareBackgroundTurn,
      browserAction,
    });

    return () => requestUnregisterAvoSurface(SURFACE);
  }, [buildContext, getAttachable, prepareBackgroundTurn, browserAction]);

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
